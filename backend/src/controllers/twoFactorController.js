const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const prisma = require('../db');
const { JWT_SECRET } = require('../middleware/auth');

let nodemailer = null;
try {
  nodemailer = require('nodemailer');
} catch {
  console.warn('[2FA] nodemailer is not installed yet. Run NPM Install on cPanel to enable SMTP email OTPs.');
}

const CONFIG_SLUG = 'system-admin-2fa-config';
const CHALLENGES_SLUG = 'system-admin-2fa-challenges';
const LOGS_SLUG = 'system-admin-2fa-logs';

const DEFAULT_2FA_CONFIG = {
  enabled: false,
  codeExpiryMinutes: 5,
  adminEmails: [], // ['admin1@gmail.com', 'admin2@gmail.com']
  adminPhones: [], // [{ label: 'Admin 1', phone: '+94 75 640 4100', callMeBotKey: '' }]
  // Email SMTP settings (Gmail App Password / cPanel Webmail)
  smtpHost: 'smtp.gmail.com',
  smtpPort: 465,
  smtpSecure: true,
  smtpUser: '',
  smtpPass: '',
  smtpFromName: 'TECHLA Admin Security',
  // Phone SMS / WhatsApp / Telegram Gateway ('none' | 'telegram' | 'notifylk' | 'textlk' | 'callmebot' | 'webhook')
  smsProvider: 'none',
  telegramBotToken: '',
  notifyUserId: '',
  notifyApiKey: '',
  notifySenderId: 'NotifyDEMO',
  textLkApiToken: '',
  textLkSenderId: 'TECHLA',
  smsWebhookUrl: '',
  // Emergency one-time backup codes (bcrypt hashed)
  backupCodeHashes: [],
  // Stealth Admin Login Access Code (lets Admin log in using a secret code instead of admin@techla.lk)
  secretAdminLoginCodeHash: '',
  blockAdminEmailLogin: false,
};

const maskSecret = (val) => {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 6) return '••••••••';
  return `${s.slice(0, 3)}••••••${s.slice(-3)}`;
};

const isMasked = (val) => typeof val === 'string' && val.includes('••••');

const maskEmail = (email) => {
  const clean = String(email || '').trim();
  const [user, domain] = clean.split('@');
  if (!user || !domain) return '***';
  const visible = user.length <= 2 ? user[0] : user.slice(0, 2);
  return `${visible}***@${domain}`;
};

const maskPhone = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 4) return '***';
  const last4 = digits.slice(-4);
  const prefix = digits.startsWith('94') ? `+94 ${digits.slice(2, 4)}` : digits.slice(0, 3);
  return `${prefix} *** ${last4}`;
};

const normalizeSlPhone94 = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('94') && digits.length >= 11) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `94${digits.slice(1)}`;
  if (digits.length === 9) return `94${digits}`;
  return digits;
};

const loadConfig = async () => {
  const rec = await prisma.category.findUnique({ where: { slug: CONFIG_SLUG } });
  const stored =
    rec && rec.columns && typeof rec.columns === 'object' && !Array.isArray(rec.columns)
      ? rec.columns
      : {};
  return {
    ...DEFAULT_2FA_CONFIG,
    ...stored,
    adminEmails: Array.isArray(stored.adminEmails) ? stored.adminEmails : [],
    adminPhones: Array.isArray(stored.adminPhones) ? stored.adminPhones : [],
    backupCodeHashes: Array.isArray(stored.backupCodeHashes) ? stored.backupCodeHashes : [],
  };
};

const saveConfig = async (cfg) => {
  const merged = { ...DEFAULT_2FA_CONFIG, ...cfg };
  await prisma.category.upsert({
    where: { slug: CONFIG_SLUG },
    update: {
      name: 'SYSTEM ADMIN 2FA CONFIG',
      icon: 'fa-shield-halved',
      order: 994,
      columns: merged,
    },
    create: {
      slug: CONFIG_SLUG,
      name: 'SYSTEM ADMIN 2FA CONFIG',
      icon: 'fa-shield-halved',
      order: 994,
      columns: merged,
    },
  });
  return merged;
};

const loadChallenges = async () => {
  const rec = await prisma.category.findUnique({ where: { slug: CHALLENGES_SLUG } });
  const list = rec && Array.isArray(rec.columns) ? rec.columns : [];
  const now = Date.now();
  return list.filter((c) => c && Number(c.expiresAt) > now);
};

const saveChallenges = async (list) => {
  const now = Date.now();
  const active = (Array.isArray(list) ? list : [])
    .filter((c) => c && Number(c.expiresAt) > now)
    .slice(0, 25);
  await prisma.category.upsert({
    where: { slug: CHALLENGES_SLUG },
    update: {
      name: 'SYSTEM ADMIN 2FA CHALLENGES',
      icon: 'fa-key',
      order: 993,
      columns: active,
    },
    create: {
      slug: CHALLENGES_SLUG,
      name: 'SYSTEM ADMIN 2FA CHALLENGES',
      icon: 'fa-key',
      order: 993,
      columns: active,
    },
  });
};

const loadLogs = async () => {
  const rec = await prisma.category.findUnique({ where: { slug: LOGS_SLUG } });
  return rec && Array.isArray(rec.columns) ? rec.columns : [];
};

const appendLog = async (entry) => {
  try {
    const existing = await loadLogs();
    const next = [{ ...entry, timestamp: new Date().toISOString() }, ...existing].slice(0, 40);
    await prisma.category.upsert({
      where: { slug: LOGS_SLUG },
      update: {
        name: 'SYSTEM ADMIN 2FA LOGS',
        icon: 'fa-clock-rotate-left',
        order: 992,
        columns: next,
      },
      create: {
        slug: LOGS_SLUG,
        name: 'SYSTEM ADMIN 2FA LOGS',
        icon: 'fa-clock-rotate-left',
        order: 992,
        columns: next,
      },
    });
  } catch (err) {
    console.warn('2FA audit log write warning:', err.message);
  }
};

/**
 * Dispatch OTP simultaneously to ALL configured Admin Emails & ALL configured Admin Phone Numbers
 */
const dispatchOtpToAllAdmins = async (config, { code, loginEmail, ip, isTest = false }) => {
  const expiryMins = Number(config.codeExpiryMinutes) || 5;
  const slTime = new Date().toLocaleString('en-LK', { timeZone: 'Asia/Colombo' });
  const label = isTest ? 'TEST VERIFICATION CODE' : 'ADMIN LOGIN VERIFICATION CODE';
  const smsText = `TECHLA.LK ${isTest ? 'TEST ' : ''}Admin 2FA Code: ${code} (Valid ${expiryMins} min). Login: ${loginEmail || 'Admin'}. If this was not you, DO NOT share this code!`;

  const emailResults = [];
  const phoneResults = [];

  // 1. SEND TO ALL CONFIGURED ADMIN EMAILS VIA SMTP
  const validEmails = (config.adminEmails || [])
    .map((e) => String(e || '').trim().toLowerCase())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));

  if (validEmails.length > 0 && config.smtpHost && config.smtpUser && config.smtpPass) {
    if (!nodemailer) {
      for (const toEmail of validEmails) {
        emailResults.push({
          target: toEmail,
          ok: false,
          message: 'nodemailer is not installed on server yet — click "Run NPM Install" then "Restart" in cPanel Node.js App.',
        });
      }
    } else {
      try {
        const transporter = nodemailer.createTransport({
        host: config.smtpHost,
        port: Number(config.smtpPort) || 465,
        secure: Boolean(config.smtpSecure ?? Number(config.smtpPort) === 465),
        auth: {
          user: config.smtpUser,
          pass: config.smtpPass,
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
      });

      const htmlBody = `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;background:#071126;color:#f8fafc;border-radius:16px;overflow:hidden;border:1px solid #1e3a8a;">
          <div style="background:linear-gradient(135deg,#0284c7,#1d4ed8);padding:22px 26px;">
            <div style="font-size:20px;font-weight:900;letter-spacing:1px;color:#ffffff;">TECHLA.LK — ADMIN SECURITY</div>
            <div style="font-size:12px;color:#e0f2fe;margin-top:4px;">${label}</div>
          </div>
          <div style="padding:26px;">
            <p style="font-size:14px;color:#cbd5e1;margin:0 0 16px;">Someone is signing in to the <strong>TECHLA Admin Dashboard</strong>. Use the 6-digit verification code below to confirm:</p>
            <div style="background:#0f172a;border:2px dashed #38bdf8;border-radius:14px;padding:18px;text-align:center;margin:16px 0;">
              <span style="font-size:34px;font-weight:900;letter-spacing:10px;color:#38bdf8;font-family:monospace;">${code}</span>
            </div>
            <p style="font-size:12px;color:#94a3b8;margin:14px 0 4px;"><strong>Account:</strong> ${loginEmail || 'Admin'}</p>
            <p style="font-size:12px;color:#94a3b8;margin:4px 0;"><strong>Time (Sri Lanka):</strong> ${slTime}</p>
            <p style="font-size:12px;color:#94a3b8;margin:4px 0;"><strong>IP Address:</strong> ${ip || 'Unknown'}</p>
            <p style="font-size:12px;color:#94a3b8;margin:4px 0 18px;"><strong>Expires in:</strong> ${expiryMins} minutes</p>
            <div style="background:#7f1d1d;color:#fecaca;padding:12px 14px;border-radius:10px;font-size:12px;">
              ⚠️ <strong>Security Alert:</strong> If neither Admin initiated this login, do NOT share this code and change the Admin password immediately!
            </div>
          </div>
        </div>
      `;

      for (const toEmail of validEmails) {
        try {
          await transporter.sendMail({
            from: `"${config.smtpFromName || 'TECHLA Admin Security'}" <${config.smtpUser}>`,
            to: toEmail,
            subject: `[TECHLA Admin] ${isTest ? 'Test ' : ''}2FA Verification Code: ${code}`,
            text: smsText,
            html: htmlBody,
          });
          emailResults.push({ target: toEmail, ok: true, message: 'Email sent' });
        } catch (err) {
          emailResults.push({ target: toEmail, ok: false, message: err.message });
        }
      }
      } catch (err) {
        for (const toEmail of validEmails) {
          emailResults.push({ target: toEmail, ok: false, message: err.message });
        }
      }
    }
  } else if (validEmails.length > 0) {
    for (const toEmail of validEmails) {
      emailResults.push({ target: toEmail, ok: false, message: 'SMTP Email settings not configured yet' });
    }
  }

  // 2. SEND TO ALL CONFIGURED ADMIN PHONE NUMBERS (TELEGRAM / SMS / WHATSAPP / WEBHOOK)
  const validPhones = (config.adminPhones || [])
    .map((item) =>
      typeof item === 'string'
        ? { label: 'Admin', phone: item.trim(), callMeBotKey: '', telegramChatId: '' }
        : {
            label: String(item?.label || 'Admin').trim(),
            phone: String(item?.phone || '').trim(),
            callMeBotKey: String(item?.callMeBotKey || '').trim(),
            telegramChatId: String(item?.telegramChatId || '').trim(),
          }
    )
    .filter((p) => normalizeSlPhone94(p.phone).length >= 9 || Boolean(p.telegramChatId));

  if (validPhones.length > 0 && config.smsProvider && config.smsProvider !== 'none') {
    if (config.smsProvider === 'telegram') {
      if (!config.telegramBotToken) {
        for (const p of validPhones) {
          phoneResults.push({ target: p.phone || p.label, label: p.label, ok: false, message: 'Telegram Bot Token missing' });
        }
      } else {
        const tgMessage = [
          `🛡️ <b>TECHLA.LK — ${isTest ? 'TEST ' : ''}ADMIN 2FA CODE</b>`,
          ``,
          `🔑 Code: <code>${code}</code>  <i>(Tap to copy)</i>`,
          `👤 Account: ${loginEmail || 'Admin'}`,
          `🕒 Time (SL): ${slTime}`,
          `🌐 IP: ${ip || 'Unknown'}`,
          `⏳ Expires in: ${expiryMins} minutes`,
          ``,
          `⚠️ If you did NOT initiate this login, DO NOT share this code!`,
        ].join('\n');

        for (const p of validPhones) {
          if (!p.telegramChatId) {
            phoneResults.push({
              target: p.phone || p.label,
              label: p.label,
              ok: false,
              message: 'Telegram Chat ID missing — tap Start on your bot & click Auto-Detect Chat IDs',
            });
            continue;
          }
          try {
            const r = await fetch(
              `https://api.telegram.org/bot${encodeURIComponent(config.telegramBotToken)}/sendMessage`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chat_id: p.telegramChatId,
                  text: tgMessage,
                  parse_mode: 'HTML',
                }),
              }
            );
            const d = await r.json().catch(() => ({}));
            if (r.ok && d.ok) {
              phoneResults.push({ target: p.phone || p.telegramChatId, label: p.label, ok: true, message: 'Telegram OTP sent instantly!' });
            } else {
              phoneResults.push({ target: p.phone || p.telegramChatId, label: p.label, ok: false, message: d.description || `Telegram HTTP ${r.status}` });
            }
          } catch (err) {
            phoneResults.push({ target: p.phone || p.telegramChatId, label: p.label, ok: false, message: err.message });
          }
        }
      }
    } else if (config.smsProvider === 'notifylk') {
      if (!config.notifyUserId || !config.notifyApiKey) {
        for (const p of validPhones) {
          phoneResults.push({ target: p.phone, label: p.label, ok: false, message: 'Notify.lk User ID or API Key missing' });
        }
      } else {
        for (const p of validPhones) {
          try {
            const to94 = normalizeSlPhone94(p.phone);
            const params = new URLSearchParams({
              user_id: config.notifyUserId,
              api_key: config.notifyApiKey,
              sender_id: config.notifySenderId || 'NotifyDEMO',
              to: to94,
              message: smsText,
            });
            const r = await fetch(`https://app.notify.lk/api/v1/send?${params.toString()}`);
            const d = await r.json().catch(() => ({}));
            if (r.ok && String(d.status || '').toLowerCase() === 'success') {
              phoneResults.push({ target: p.phone, label: p.label, ok: true, message: 'Notify.lk SMS sent' });
            } else {
              phoneResults.push({ target: p.phone, label: p.label, ok: false, message: d.data || d.message || `HTTP ${r.status}` });
            }
          } catch (err) {
            phoneResults.push({ target: p.phone, label: p.label, ok: false, message: err.message });
          }
        }
      }
    } else if (config.smsProvider === 'textlk') {
      if (!config.textLkApiToken) {
        for (const p of validPhones) {
          phoneResults.push({ target: p.phone, label: p.label, ok: false, message: 'Text.lk API Token missing' });
        }
      } else {
        for (const p of validPhones) {
          try {
            const to94 = normalizeSlPhone94(p.phone);
            const r = await fetch('https://app.text.lk/api/v3/sms/send', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${config.textLkApiToken}`,
                'Content-Type': 'application/json',
                Accept: 'application/json',
              },
              body: JSON.stringify({
                recipient: to94,
                sender_id: config.textLkSenderId || 'TECHLA',
                type: 'plain',
                message: smsText,
              }),
            });
            const d = await r.json().catch(() => ({}));
            if (r.ok && String(d.status || '').toLowerCase() === 'success') {
              phoneResults.push({ target: p.phone, label: p.label, ok: true, message: 'Text.lk SMS sent' });
            } else {
              phoneResults.push({ target: p.phone, label: p.label, ok: false, message: d.message || `HTTP ${r.status}` });
            }
          } catch (err) {
            phoneResults.push({ target: p.phone, label: p.label, ok: false, message: err.message });
          }
        }
      }
    } else if (config.smsProvider === 'callmebot') {
      for (const p of validPhones) {
        if (!p.callMeBotKey) {
          phoneResults.push({ target: p.phone, label: p.label, ok: false, message: 'CallMeBot API key missing for this number' });
          continue;
        }
        try {
          const to94 = normalizeSlPhone94(p.phone);
          const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(to94)}&text=${encodeURIComponent(smsText)}&apikey=${encodeURIComponent(p.callMeBotKey)}`;
          const r = await fetch(url);
          const txt = await r.text();
          if (r.ok && !/error|invalid/i.test(txt)) {
            phoneResults.push({ target: p.phone, label: p.label, ok: true, message: 'WhatsApp OTP sent (CallMeBot)' });
          } else {
            phoneResults.push({ target: p.phone, label: p.label, ok: false, message: txt.slice(0, 100) || `HTTP ${r.status}` });
          }
        } catch (err) {
          phoneResults.push({ target: p.phone, label: p.label, ok: false, message: err.message });
        }
      }
    } else if (config.smsProvider === 'webhook') {
      if (!config.smsWebhookUrl) {
        for (const p of validPhones) {
          phoneResults.push({ target: p.phone, label: p.label, ok: false, message: 'SMS/WhatsApp Webhook URL missing' });
        }
      } else {
        try {
          const r = await fetch(config.smsWebhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              event: isTest ? 'TECHLA_ADMIN_2FA_TEST' : 'TECHLA_ADMIN_2FA_OTP',
              code,
              message: smsText,
              loginEmail,
              ip,
              phones: validPhones.map((p) => ({ label: p.label, phone: normalizeSlPhone94(p.phone) })),
              emails: validEmails,
              expiresInMinutes: expiryMins,
              timestamp: new Date().toISOString(),
            }),
          });
          for (const p of validPhones) {
            phoneResults.push({
              target: p.phone,
              label: p.label,
              ok: r.ok,
              message: r.ok ? 'Dispatched via Webhook' : `Webhook HTTP ${r.status}`,
            });
          }
        } catch (err) {
          for (const p of validPhones) {
            phoneResults.push({ target: p.phone, label: p.label, ok: false, message: err.message });
          }
        }
      }
    }
  } else if (validPhones.length > 0) {
    for (const p of validPhones) {
      phoneResults.push({ target: p.phone, label: p.label, ok: false, message: 'Phone SMS/WhatsApp gateway not selected yet' });
    }
  }

  return {
    emailResults,
    phoneResults,
    emailsSent: emailResults.filter((r) => r.ok).length,
    phonesSent: phoneResults.filter((r) => r.ok).length,
    totalSent: emailResults.filter((r) => r.ok).length + phoneResults.filter((r) => r.ok).length,
  };
};

/**
 * Stealth Admin Access Code Lookup:
 * Allows Admin to sign in using a secret access code in the login identifier box instead of admin@techla.lk.
 */
exports.resolveAdminSecretLogin = async (rawIdentifier) => {
  const input = String(rawIdentifier || '').trim();
  if (!input || input.length < 4) return null;

  const config = await loadConfig();
  if (!config.secretAdminLoginCodeHash) return null;

  const matched = await bcrypt.compare(input, config.secretAdminLoginCodeHash);
  if (!matched) return null;

  const adminUser = await prisma.user.findFirst({
    where: { role: 'ADMIN' },
    orderBy: { createdAt: 'asc' },
  });
  return adminUser || null;
};

exports.isAdminEmailLoginBlocked = async () => {
  const config = await loadConfig();
  return Boolean(config.blockAdminEmailLogin && config.secretAdminLoginCodeHash);
};

/**
 * Helper used by authController.login & authController.googleLogin:
 * Checks whether Admin 2FA is active and creates + dispatches a 6-digit OTP challenge.
 */
exports.initiateAdmin2FAIfRequired = async (user, req) => {
  if (!user || user.role !== 'ADMIN') return null;

  const config = await loadConfig();
  if (!config.enabled) return null;

  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = await bcrypt.hash(code, 10);
  const challengeId = '2fa_' + crypto.randomBytes(14).toString('hex');
  const expiryMins = Math.min(Math.max(2, Number(config.codeExpiryMinutes) || 5), 15);
  const now = Date.now();
  const ip = req.ip || req.headers['x-forwarded-for'] || 'unknown';

  const delivery = await dispatchOtpToAllAdmins(config, {
    code,
    loginEmail: user.email,
    ip,
    isTest: false,
  });

  const challenges = await loadChallenges();
  challenges.unshift({
    challengeId,
    userId: user.id,
    email: user.email,
    codeHash,
    attempts: 0,
    maxAttempts: 5,
    lastSentAt: now,
    expiresAt: now + expiryMins * 60 * 1000,
    ip,
  });
  await saveChallenges(challenges);

  await appendLog({
    event: 'OTP_SENT',
    loginEmail: user.email,
    ip,
    emailsSent: delivery.emailsSent,
    phonesSent: delivery.phonesSent,
    status: delivery.totalSent > 0 ? 'SENT' : 'DELIVERY_FAILED',
  });

  return {
    requires2FA: true,
    challengeId,
    expiresInSeconds: expiryMins * 60,
    maskedEmails: (config.adminEmails || []).filter(Boolean).map(maskEmail),
    maskedPhones: (config.adminPhones || [])
      .map((p) => (typeof p === 'string' ? p : p?.phone))
      .filter(Boolean)
      .map(maskPhone),
    delivery: {
      emailsSent: delivery.emailsSent,
      phonesSent: delivery.phonesSent,
      totalSent: delivery.totalSent,
    },
    message:
      delivery.totalSent > 0
        ? 'Verification code sent to Admin emails & phone numbers. Enter the 6-digit code to continue.'
        : '2FA is active, but OTP delivery failed. Use an Emergency Backup Code or check your SMTP/SMS gateway.',
  };
};

/**
 * Public (Rate-Limited): Verify 6-Digit OTP OR 8-Char Emergency Backup Code
 */
exports.verifyAdmin2FA = async (req, res) => {
  try {
    const { challengeId, code } = req.body || {};
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!challengeId || !cleanCode) {
      return res.status(400).json({ error: 'Verification code is required' });
    }

    const challenges = await loadChallenges();
    const idx = challenges.findIndex((c) => c.challengeId === challengeId);
    if (idx === -1) {
      return res.status(401).json({ error: 'Verification session expired. Please sign in again.' });
    }

    const challenge = challenges[idx];
    if (challenge.attempts >= (challenge.maxAttempts || 5)) {
      challenges.splice(idx, 1);
      await saveChallenges(challenges);
      return res.status(429).json({ error: 'Too many invalid attempts. Please sign in again for a new code.' });
    }

    let matched = false;
    let usedBackupCode = false;

    // 1. Check 6-digit OTP first
    const digitsOnly = cleanCode.replace(/\s+/g, '');
    if (/^\d{6}$/.test(digitsOnly)) {
      matched = await bcrypt.compare(digitsOnly, challenge.codeHash);
    }

    // 2. If not matched, check single-use Emergency Backup Recovery Codes
    if (!matched && cleanCode.length >= 8) {
      const config = await loadConfig();
      const hashes = Array.isArray(config.backupCodeHashes) ? config.backupCodeHashes : [];
      for (let i = 0; i < hashes.length; i++) {
        if (await bcrypt.compare(cleanCode, hashes[i])) {
          matched = true;
          usedBackupCode = true;
          // Consume this backup code permanently (single-use)
          const remaining = hashes.filter((_, hIdx) => hIdx !== i);
          await saveConfig({ ...config, backupCodeHashes: remaining });
          break;
        }
      }
    }

    if (!matched) {
      challenge.attempts = (challenge.attempts || 0) + 1;
      challenges[idx] = challenge;
      await saveChallenges(challenges);
      await appendLog({
        event: 'OTP_FAILED',
        loginEmail: challenge.email,
        ip: req.ip || 'unknown',
        attempts: challenge.attempts,
      });
      const left = Math.max(0, (challenge.maxAttempts || 5) - challenge.attempts);
      return res.status(401).json({
        error: left > 0
          ? `Invalid verification code. ${left} attempt${left === 1 ? '' : 's'} remaining.`
          : 'Too many failed attempts. Please sign in again.',
      });
    }

    // Success! Consume challenge (single-use) and issue real Admin JWT
    challenges.splice(idx, 1);
    await saveChallenges(challenges);

    const user = await prisma.user.findUnique({ where: { id: challenge.userId } });
    if (!user || user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Admin account not found' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    await appendLog({
      event: usedBackupCode ? 'VERIFIED_BACKUP_CODE' : 'OTP_VERIFIED',
      loginEmail: user.email,
      ip: req.ip || 'unknown',
    });

    res.json({
      message: 'Admin 2-Step Verification successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('verifyAdmin2FA error:', err);
    res.status(500).json({ error: '2FA verification failed' });
  }
};

/**
 * Public (Rate-Limited): Resend Fresh 6-Digit OTP for an Active Challenge (30s cooldown)
 */
exports.resendAdmin2FA = async (req, res) => {
  try {
    const { challengeId } = req.body || {};
    if (!challengeId) return res.status(400).json({ error: 'Missing challengeId' });

    const challenges = await loadChallenges();
    const idx = challenges.findIndex((c) => c.challengeId === challengeId);
    if (idx === -1) {
      return res.status(401).json({ error: 'Verification session expired. Please sign in again.' });
    }

    const challenge = challenges[idx];
    const now = Date.now();
    if (now - Number(challenge.lastSentAt || 0) < 28000) {
      return res.status(429).json({ error: 'Please wait 30 seconds before requesting another code.' });
    }

    const config = await loadConfig();
    const code = String(crypto.randomInt(100000, 1000000));
    const codeHash = await bcrypt.hash(code, 10);
    const expiryMins = Math.min(Math.max(2, Number(config.codeExpiryMinutes) || 5), 15);

    const delivery = await dispatchOtpToAllAdmins(config, {
      code,
      loginEmail: challenge.email,
      ip: req.ip || 'unknown',
      isTest: false,
    });

    challenges[idx] = {
      ...challenge,
      codeHash,
      attempts: 0,
      lastSentAt: now,
      expiresAt: now + expiryMins * 60 * 1000,
    };
    await saveChallenges(challenges);

    res.json({
      message: 'A new 6-digit verification code has been sent to all Admin emails & phone numbers.',
      expiresInSeconds: expiryMins * 60,
      delivery: {
        emailsSent: delivery.emailsSent,
        phonesSent: delivery.phonesSent,
        totalSent: delivery.totalSent,
      },
    });
  } catch (err) {
    console.error('resendAdmin2FA error:', err);
    res.status(500).json({ error: 'Failed to resend verification code' });
  }
};

/**
 * Admin-Only: Get 2FA Config (Secrets Masked) + Audit Logs
 */
exports.get2FAConfig = async (req, res) => {
  try {
    const config = await loadConfig();
    const logs = await loadLogs();

    res.json({
      enabled: Boolean(config.enabled),
      codeExpiryMinutes: Number(config.codeExpiryMinutes) || 5,
      adminEmails: config.adminEmails,
      adminPhones: (config.adminPhones || []).map((p) =>
        typeof p === 'string'
          ? { label: 'Admin', phone: p, callMeBotKey: '', hasCallMeBotKey: false, telegramChatId: '' }
          : {
              label: p.label || 'Admin',
              phone: p.phone || '',
              callMeBotKey: maskSecret(p.callMeBotKey),
              hasCallMeBotKey: Boolean(p.callMeBotKey),
              telegramChatId: p.telegramChatId || '',
            }
      ),
      smtpHost: config.smtpHost || 'smtp.gmail.com',
      smtpPort: Number(config.smtpPort) || 465,
      smtpSecure: Boolean(config.smtpSecure),
      smtpUser: config.smtpUser || '',
      smtpPassMasked: maskSecret(config.smtpPass),
      hasSmtpPass: Boolean(config.smtpPass),
      smtpFromName: config.smtpFromName || 'TECHLA Admin Security',
      smsProvider: config.smsProvider || 'none',
      telegramBotTokenMasked: maskSecret(config.telegramBotToken),
      hasTelegramBotToken: Boolean(config.telegramBotToken),
      notifyUserId: config.notifyUserId || '',
      notifyApiKeyMasked: maskSecret(config.notifyApiKey),
      hasNotifyApiKey: Boolean(config.notifyApiKey),
      notifySenderId: config.notifySenderId || 'NotifyDEMO',
      textLkApiTokenMasked: maskSecret(config.textLkApiToken),
      hasTextLkApiToken: Boolean(config.textLkApiToken),
      textLkSenderId: config.textLkSenderId || 'TECHLA',
      smsWebhookUrl: config.smsWebhookUrl || '',
      backupCodesRemaining: (config.backupCodeHashes || []).length,
      hasSecretAdminCode: Boolean(config.secretAdminLoginCodeHash),
      blockAdminEmailLogin: Boolean(config.blockAdminEmailLogin && config.secretAdminLoginCodeHash),
      smtpAvailable: Boolean(nodemailer),
      logs: logs.slice(0, 20),
    });
  } catch (err) {
    console.error('get2FAConfig error:', err);
    res.status(500).json({ error: 'Failed to load Admin 2FA settings' });
  }
};

/**
 * Admin-Only: Save 2FA Config (Emails, Phone Numbers, SMTP, SMS/WhatsApp Gateway & Enable Switch)
 */
exports.update2FAConfig = async (req, res) => {
  try {
    const existing = await loadConfig();
    const body = req.body || {};

    const keepOrUpdate = (incoming, current) => {
      if (incoming === undefined) return current;
      if (incoming === '') return '';
      if (isMasked(incoming)) return current;
      return String(incoming).trim();
    };

    const nextEmails = Array.isArray(body.adminEmails)
      ? Array.from(
          new Set(
            body.adminEmails
              .map((e) => String(e || '').trim().toLowerCase())
              .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
          )
        )
      : existing.adminEmails;

    const existingPhonesMap = new Map(
      (existing.adminPhones || []).map((p) => [
        normalizeSlPhone94(typeof p === 'string' ? p : p?.phone),
        typeof p === 'string' ? '' : p?.callMeBotKey || '',
      ])
    );

    const nextPhones = Array.isArray(body.adminPhones)
      ? body.adminPhones
          .map((item, i) => {
            const rawPhone = typeof item === 'string' ? item : item?.phone;
            const clean = String(rawPhone || '').trim();
            const tgChat = typeof item === 'object' ? String(item?.telegramChatId || '').trim() : '';
            if (!clean && !tgChat) return null;
            const prevKey = existingPhonesMap.get(normalizeSlPhone94(clean)) || '';
            return {
              label: String((typeof item === 'object' ? item?.label : '') || `Admin ${i + 1}`).trim(),
              phone: clean,
              callMeBotKey: keepOrUpdate(typeof item === 'object' ? item?.callMeBotKey : undefined, prevKey),
              telegramChatId: tgChat,
            };
          })
          .filter(Boolean)
      : existing.adminPhones;

    const nextSmtpHost = body.smtpHost !== undefined ? String(body.smtpHost).trim() : existing.smtpHost;
    const nextSmtpPort = body.smtpPort !== undefined ? Number(body.smtpPort) || 465 : existing.smtpPort;
    const nextSmtpSecure = body.smtpSecure !== undefined ? Boolean(body.smtpSecure) : nextSmtpPort === 465;
    const nextSmtpUser = body.smtpUser !== undefined ? String(body.smtpUser).trim() : existing.smtpUser;
    const nextSmtpPass = keepOrUpdate(body.smtpPass, existing.smtpPass);
    const nextSmsProvider = ['none', 'telegram', 'notifylk', 'textlk', 'callmebot', 'webhook'].includes(body.smsProvider)
      ? body.smsProvider
      : existing.smsProvider;
    const nextTelegramToken = keepOrUpdate(body.telegramBotToken, existing.telegramBotToken);
    const nextNotifyUserId = body.notifyUserId !== undefined ? String(body.notifyUserId).trim() : existing.notifyUserId;
    const nextNotifyApiKey = keepOrUpdate(body.notifyApiKey, existing.notifyApiKey);
    const nextTextLkToken = keepOrUpdate(body.textLkApiToken, existing.textLkApiToken);
    const nextSmsWebhook = body.smsWebhookUrl !== undefined ? String(body.smsWebhookUrl).trim() : existing.smsWebhookUrl;

    const wantsEnabled = body.enabled !== undefined ? Boolean(body.enabled) : existing.enabled;

    // Handle optional Stealth Admin Login Access Code update
    let nextSecretCodeHash = existing.secretAdminLoginCodeHash || '';
    if (body.clearSecretAdminCode === true) {
      nextSecretCodeHash = '';
    } else if (typeof body.newSecretAdminCode === 'string' && body.newSecretAdminCode.trim().length > 0) {
      const cleanCode = body.newSecretAdminCode.trim();
      if (cleanCode.length < 4) {
        return res.status(400).json({ error: 'Secret Admin Access Code must be at least 4 characters long.' });
      }
      if (cleanCode.includes('@')) {
        return res.status(400).json({ error: 'Secret Admin Access Code should NOT look like an email address (avoid "@").' });
      }
      nextSecretCodeHash = await bcrypt.hash(cleanCode, 10);
    }

    const wantsBlockAdminEmail =
      body.blockAdminEmailLogin !== undefined
        ? Boolean(body.blockAdminEmailLogin)
        : Boolean(existing.blockAdminEmailLogin);

    if (wantsBlockAdminEmail && !nextSecretCodeHash) {
      return res.status(400).json({
        error: 'Safety Lock: Set a Secret Admin Access Code first before blocking standard admin@techla.lk email login!',
      });
    }

    // ZERO-LOCKOUT SAFETY CHECK: Cannot enable 2FA unless at least 1 delivery channel is actually configured!
    const emailReady = nextEmails.length > 0 && Boolean(nextSmtpHost && nextSmtpUser && nextSmtpPass);
    const phoneReady =
      nextPhones.length > 0 &&
      ((nextSmsProvider === 'telegram' && Boolean(nextTelegramToken) && nextPhones.some((p) => Boolean(p.telegramChatId))) ||
        (nextSmsProvider === 'notifylk' && Boolean(nextNotifyUserId && nextNotifyApiKey)) ||
        (nextSmsProvider === 'textlk' && Boolean(nextTextLkToken)) ||
        (nextSmsProvider === 'callmebot' && nextPhones.some((p) => Boolean(p.callMeBotKey))) ||
        (nextSmsProvider === 'webhook' && Boolean(nextSmsWebhook)));

    if (wantsEnabled && !emailReady && !phoneReady) {
      return res.status(400).json({
        error:
          'Safety Lock: To prevent locking yourself out, add at least 1 Admin Email + SMTP credentials (or 1 Admin Phone + SMS/WhatsApp Gateway) before turning 2-Step Verification ON!',
      });
    }

    const nextConfig = {
      ...existing,
      enabled: wantsEnabled,
      codeExpiryMinutes: Math.min(Math.max(2, Number(body.codeExpiryMinutes) || 5), 15),
      adminEmails: nextEmails,
      adminPhones: nextPhones,
      smtpHost: nextSmtpHost,
      smtpPort: nextSmtpPort,
      smtpSecure: nextSmtpSecure,
      smtpUser: nextSmtpUser,
      smtpPass: nextSmtpPass,
      smtpFromName: body.smtpFromName !== undefined ? String(body.smtpFromName).trim() : existing.smtpFromName,
      smsProvider: nextSmsProvider,
      telegramBotToken: nextTelegramToken,
      notifyUserId: nextNotifyUserId,
      notifyApiKey: nextNotifyApiKey,
      notifySenderId: body.notifySenderId !== undefined ? String(body.notifySenderId).trim() : existing.notifySenderId,
      textLkApiToken: nextTextLkToken,
      textLkSenderId: body.textLkSenderId !== undefined ? String(body.textLkSenderId).trim() : existing.textLkSenderId,
      smsWebhookUrl: nextSmsWebhook,
      secretAdminLoginCodeHash: nextSecretCodeHash,
      blockAdminEmailLogin: Boolean(wantsBlockAdminEmail && nextSecretCodeHash),
    };

    await saveConfig(nextConfig);
    await appendLog({
      event: 'CONFIG_UPDATED',
      loginEmail: req.user?.email || 'Admin',
      ip: req.ip || 'unknown',
      enabled: nextConfig.enabled,
      emailCount: nextEmails.length,
      phoneCount: nextPhones.length,
    });

    // Return refreshed masked view
    return exports.get2FAConfig(req, res);
  } catch (err) {
    console.error('update2FAConfig error:', err);
    res.status(500).json({ error: 'Failed to save Admin 2FA settings' });
  }
};

/**
 * Admin-Only: Send a Real Test 6-Digit OTP to All Configured Admin Emails & Phone Numbers
 */
exports.sendTest2FAOtp = async (req, res) => {
  try {
    const config = await loadConfig();
    if ((config.adminEmails || []).length === 0 && (config.adminPhones || []).length === 0) {
      return res.status(400).json({ error: 'Add at least 1 Admin Email or Phone Number and click Save first.' });
    }

    const testCode = String(crypto.randomInt(100000, 1000000));
    const delivery = await dispatchOtpToAllAdmins(config, {
      code: testCode,
      loginEmail: req.user?.email || 'Admin',
      ip: req.ip || 'unknown',
      isTest: true,
    });

    res.json({
      message:
        delivery.totalSent > 0
          ? `Test OTP (${testCode}) delivered to ${delivery.emailsSent} email(s) and ${delivery.phonesSent} phone(s)!`
          : 'No test OTP could be delivered — check the error details below.',
      testCode,
      ...delivery,
    });
  } catch (err) {
    console.error('sendTest2FAOtp error:', err);
    res.status(500).json({ error: 'Failed to send test OTP' });
  }
};

/**
 * Admin-Only: Generate 6 Single-Use Emergency Backup Recovery Codes (Zero Lockout Safety Net)
 */
exports.generateBackupCodes = async (req, res) => {
  try {
    const config = await loadConfig();
    const plaintextCodes = [];
    const hashes = [];

    for (let i = 0; i < 6; i++) {
      const part1 = crypto.randomBytes(2).toString('hex').toUpperCase();
      const part2 = crypto.randomBytes(2).toString('hex').toUpperCase();
      const code = `${part1}-${part2}`;
      plaintextCodes.push(code);
      hashes.push(await bcrypt.hash(code, 10));
    }

    await saveConfig({ ...config, backupCodeHashes: hashes });
    await appendLog({
      event: 'BACKUP_CODES_GENERATED',
      loginEmail: req.user?.email || 'Admin',
      ip: req.ip || 'unknown',
    });

    res.json({
      message: '6 Emergency Backup Codes generated! Copy & store them safely — they will only be shown once.',
      codes: plaintextCodes,
      backupCodesRemaining: hashes.length,
    });
  } catch (err) {
    console.error('generateBackupCodes error:', err);
    res.status(500).json({ error: 'Failed to generate backup codes' });
  }
};

/**
 * Admin-Only: Auto-Detect Telegram Chat IDs of Admins who tapped Start on the Bot
 */
exports.detectTelegramChats = async (req, res) => {
  try {
    const config = await loadConfig();
    const rawIncoming = String(req.body?.telegramBotToken || '').trim();
    const botToken = rawIncoming && !isMasked(rawIncoming) ? rawIncoming : config.telegramBotToken;

    if (!botToken) {
      return res.status(400).json({ error: 'Please paste your Telegram Bot Token from @BotFather first.' });
    }

    const r = await fetch(`https://api.telegram.org/bot${encodeURIComponent(botToken)}/getUpdates`);
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.ok) {
      return res.status(400).json({ error: data.description || 'Invalid Telegram Bot Token' });
    }

    const chatMap = new Map();
    for (const upd of data.result || []) {
      const chat = upd?.message?.chat || upd?.my_chat_member?.chat;
      if (!chat || !chat.id) continue;
      const idStr = String(chat.id);
      const displayName = [chat.first_name, chat.last_name].filter(Boolean).join(' ') || chat.title || chat.username || idStr;
      chatMap.set(idStr, {
        chatId: idStr,
        name: displayName,
        username: chat.username ? `@${chat.username}` : '',
        type: chat.type || 'private',
      });
    }

    const chats = Array.from(chatMap.values());
    res.json({
      chats,
      message:
        chats.length > 0
          ? `Found ${chats.length} Telegram chat(s)! Click to assign to Admin 1 / Admin 2.`
          : 'No messages found yet — open your bot in Telegram and tap "Start" (or send "hi") on each Admin phone, then click Auto-Detect again!',
    });
  } catch (err) {
    console.error('detectTelegramChats error:', err);
    res.status(500).json({ error: 'Failed to detect Telegram chats' });
  }
};
