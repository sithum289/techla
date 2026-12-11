const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const twoFactorController = require('../controllers/twoFactorController');
const { verifyToken, requireAdmin } = require('../middleware/auth');

// Auth Routes
router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/google', authController.googleLogin);
router.post('/2fa/verify', twoFactorController.verifyAdmin2FA);
router.post('/2fa/resend', twoFactorController.resendAdmin2FA);
router.post('/change-password', verifyToken, authController.changePassword);
router.get('/me', verifyToken, authController.getMe);
router.get('/users', verifyToken, authController.getAllUsers);

// Admin-Only 2-Step Verification Management Routes
router.get('/2fa/config', requireAdmin, twoFactorController.get2FAConfig);
router.put('/2fa/config', requireAdmin, twoFactorController.update2FAConfig);
router.post('/2fa/test', requireAdmin, twoFactorController.sendTest2FAOtp);
router.post('/2fa/backup-codes', requireAdmin, twoFactorController.generateBackupCodes);
router.post('/2fa/telegram-detect', requireAdmin, twoFactorController.detectTelegramChats);

module.exports = router;