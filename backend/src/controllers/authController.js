const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const prisma = require('../db');
const { JWT_SECRET } = require('../middleware/auth');
const twoFactorController = require('./twoFactorController');
const {
  isValidEmail,
  isValidSriLankanPhone,
  isValidName,
  isValidPassword,
  cleanPhone,
} = require('../utils/validators');

/**
 * Register user (Email & Password)
 */
exports.register = async (req, res) => {
  try {
    const { email, password, name, phone } = req.body;
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(name || '').trim();
    const sanitizedPhone = phone ? cleanPhone(phone) : '';

    if (!cleanEmail || !isValidEmail(cleanEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address' });
    }
    if (!isValidPassword(password)) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }
    if (cleanName && !isValidName(cleanName)) {
      return res.status(400).json({ error: 'Please provide a valid full name (at least 2 characters)' });
    }
    if (sanitizedPhone && !isValidSriLankanPhone(sanitizedPhone)) {
      return res.status(400).json({ error: 'Please enter a valid Sri Lankan phone number (e.g. 0771234567)' });
    }

    const existingUser = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existingUser) {
      return res.status(400).json({ error: 'Email is already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        email: cleanEmail,
        password: hashedPassword,
        name: cleanName || '',
        phone: sanitizedPhone,
        role: 'USER',
      },
    });

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
};

/**
 * Login user (Email & Password — also supports Stealth Admin Access Code!)
 */
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const rawIdentifier = String(email || '').trim();
    if (!rawIdentifier || !password) {
      return res.status(400).json({ error: 'Please enter your email and password' });
    }

    // 1. Check Stealth Admin Access Code first (non-email secret code for Admin login)
    let user = await twoFactorController.resolveAdminSecretLogin(rawIdentifier);
    const loggedViaSecretCode = Boolean(user);

    // 2. Otherwise fall back to standard Email lookup
    if (!user) {
      const cleanEmail = rawIdentifier.toLowerCase();
      if (!isValidEmail(cleanEmail)) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }
      user = await prisma.user.findUnique({ where: { email: cleanEmail } });
      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }
      // If Admin enabled "Require Secret Access Code ONLY", reject standard admin@techla.lk email login!
      if (user.role === 'ADMIN' && (await twoFactorController.isAdminEmailLoginBlocked())) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Admin 2-Step Verification Check (sends 6-digit OTP to ALL configured Admin emails & phones)
    const twoFactorChallenge = await twoFactorController.initiateAdmin2FAIfRequired(user, req);
    if (twoFactorChallenge) {
      return res.json(twoFactorChallenge);
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: loggedViaSecretCode ? 'Admin login successful' : 'Login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
};

/**
 * Google OAuth Login & Register (Single Click with Google)
 */
exports.googleLogin = async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ error: 'Google credential token is required' });
    }

    // Verify token with Google TokenInfo API
    const googleVerifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${credential}`);
    if (!googleVerifyRes.ok) {
      return res.status(401).json({ error: 'Invalid Google authentication token' });
    }

    const payload = await googleVerifyRes.json();
    const { sub: googleId, email: rawEmail, name, picture, aud, email_verified } = payload;

    // Security Check 1: Verify Google token was issued specifically for Techla's Google Client ID
    const expectedClientId =
      process.env.GOOGLE_CLIENT_ID ||
      '996050949395-spfcg1ku7llkdcpo1favluca81tn5liu.apps.googleusercontent.com';
    if (aud !== expectedClientId) {
      return res.status(401).json({ error: 'Invalid Google token audience' });
    }

    // Security Check 2: Require verified Google email
    const isEmailVerified = email_verified === true || email_verified === 'true';
    const email = rawEmail ? String(rawEmail).trim().toLowerCase() : '';
    if (!email || !isEmailVerified) {
      return res.status(400).json({ error: 'Verified email is required for Google sign-in' });
    }

    // Check if user already exists
    let user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      // Auto-register new Google user
      const randomPassword = await bcrypt.hash(`google_${googleId}_${Date.now()}`, 10);
      user = await prisma.user.create({
        data: {
          email,
          name: name || email.split('@')[0],
          googleId,
          avatar: picture || '',
          password: randomPassword,
          role: 'USER',
        },
      });
    } else if (!user.googleId) {
      // Link Google ID if registered with same email
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleId,
          avatar: picture || user.avatar,
        },
      });
    }

    // Admin 2-Step Verification Check for Google Sign-In as well
    const twoFactorChallenge = await twoFactorController.initiateAdmin2FAIfRequired(user, req);
    if (twoFactorChallenge) {
      return res.json(twoFactorChallenge);
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Google login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Google login error:', error);
    res.status(500).json({ error: 'Google sign-in failed' });
  }
};

/**
 * Change Password (for logged in User or Admin)
 */
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }
    if (!isValidPassword(newPassword)) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long' });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const isValid = await bcrypt.compare(currentPassword, user.password);
    if (!isValid) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    });

    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Failed to update password' });
  }
};

/**
 * Current User Profile
 */
exports.getMe = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, email: true, name: true, phone: true, avatar: true, googleId: true, role: true, createdAt: true },
    });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch user' });
  }
};

/**
 * Admin: Get all registered customers / users with order counts
 */
exports.getAllUsers = async (req, res) => {
  try {
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        avatar: true,
        googleId: true,
        role: true,
        createdAt: true,
        _count: {
          select: { orders: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(users);
  } catch (error) {
    console.error('Fetch users error:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
};
