import React, { useState, useEffect, useCallback } from 'react';
import { API_BASE_URL } from '../constants/api';

export default function Admin2FASecurity({ token }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [generatingBackup, setGeneratingBackup] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [testResult, setTestResult] = useState(null);
  const [freshBackupCodes, setFreshBackupCodes] = useState([]);
  const [copiedBackup, setCopiedBackup] = useState(false);

  const [form, setForm] = useState({
    enabled: false,
    codeExpiryMinutes: 5,
    adminEmails: [''],
    adminPhones: [
      { label: 'Admin 1', phone: '', callMeBotKey: '', telegramChatId: '' },
      { label: 'Admin 2', phone: '', callMeBotKey: '', telegramChatId: '' },
    ],
    smtpHost: 'smtp.gmail.com',
    smtpPort: 465,
    smtpSecure: true,
    smtpUser: '',
    smtpPass: '',
    smtpFromName: 'TECHLA Admin Security',
    smsProvider: 'none',
    telegramBotToken: '',
    notifyUserId: '',
    notifyApiKey: '',
    notifySenderId: 'NotifyDEMO',
    textLkApiToken: '',
    textLkSenderId: 'TECHLA',
    smsWebhookUrl: '',
    newSecretAdminCode: '',
    blockAdminEmailLogin: false,
    secretCodeApproverEmail: 'grouptechla@gmail.com',
  });
  const [detectingTg, setDetectingTg] = useState(false);
  const [detectedTgChats, setDetectedTgChats] = useState([]);
  const [hasSecretAdminCode, setHasSecretAdminCode] = useState(false);
  const [showSecretCodeInput, setShowSecretCodeInput] = useState(false);
  const [secretCodeApproverEmail, setSecretCodeApproverEmail] = useState('grouptechla@gmail.com');
  const [secretCodeEditUnlocked, setSecretCodeEditUnlocked] = useState(false);
  const [secretCodeEditUnlockedUntil, setSecretCodeEditUnlockedUntil] = useState(0);
  const [secretCodeApprovalPending, setSecretCodeApprovalPending] = useState(false);
  const [requestingSecretUnlock, setRequestingSecretUnlock] = useState(false);
  const [checkingUnlockStatus, setCheckingUnlockStatus] = useState(false);
  const [backupCodesRemaining, setBackupCodesRemaining] = useState(0);
  const [logs, setLogs] = useState([]);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/auth/2fa/config`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setForm({
          enabled: Boolean(data.enabled),
          codeExpiryMinutes: Number(data.codeExpiryMinutes) || 5,
          adminEmails:
            Array.isArray(data.adminEmails) && data.adminEmails.length > 0
              ? data.adminEmails
              : [''],
          adminPhones:
            Array.isArray(data.adminPhones) && data.adminPhones.length > 0
              ? data.adminPhones.map((p, idx) => ({
                  label: p.label || `Admin ${idx + 1}`,
                  phone: p.phone || '',
                  callMeBotKey: p.callMeBotKey || '',
                  telegramChatId: p.telegramChatId || '',
                }))
              : [
                  { label: 'Admin 1', phone: '', callMeBotKey: '', telegramChatId: '' },
                  { label: 'Admin 2', phone: '', callMeBotKey: '', telegramChatId: '' },
                ],
          smtpHost: data.smtpHost || 'smtp.gmail.com',
          smtpPort: Number(data.smtpPort) || 465,
          smtpSecure: data.smtpSecure !== undefined ? Boolean(data.smtpSecure) : true,
          smtpUser: data.smtpUser || '',
          smtpPass: data.smtpPassMasked || '',
          smtpFromName: data.smtpFromName || 'TECHLA Admin Security',
          smsProvider: data.smsProvider || 'none',
          telegramBotToken: data.telegramBotTokenMasked || '',
          notifyUserId: data.notifyUserId || '',
          notifyApiKey: data.notifyApiKeyMasked || '',
          notifySenderId: data.notifySenderId || 'NotifyDEMO',
          textLkApiToken: data.textLkApiTokenMasked || '',
          textLkSenderId: data.textLkSenderId || 'TECHLA',
          smsWebhookUrl: data.smsWebhookUrl || '',
          newSecretAdminCode: '',
          blockAdminEmailLogin: Boolean(data.blockAdminEmailLogin),
          secretCodeApproverEmail: data.secretCodeApproverEmail || 'grouptechla@gmail.com',
        });
        setHasSecretAdminCode(Boolean(data.hasSecretAdminCode));
        setSecretCodeApproverEmail(data.secretCodeApproverEmail || 'grouptechla@gmail.com');
        setSecretCodeEditUnlocked(Boolean(data.secretCodeEditUnlocked));
        setSecretCodeEditUnlockedUntil(Number(data.secretCodeEditUnlockedUntil || 0));
        setSecretCodeApprovalPending(Boolean(data.secretCodeApprovalPending));
        setBackupCodesRemaining(Number(data.backupCodesRemaining) || 0);
        setLogs(Array.isArray(data.logs) ? data.logs : []);
      }
    } catch (err) {
      console.error('Failed to fetch 2FA config:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) loadConfig();
  }, [token, loadConfig]);

  const checkSecretUnlockStatus = useCallback(
    async (silent = false) => {
      if (!token) return;
      if (!silent) setCheckingUnlockStatus(true);
      try {
        const res = await fetch(`${API_BASE_URL}/auth/2fa/config`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          const nowUnlocked = Boolean(data.secretCodeEditUnlocked);
          setHasSecretAdminCode(Boolean(data.hasSecretAdminCode));
          setSecretCodeApproverEmail(data.secretCodeApproverEmail || 'grouptechla@gmail.com');
          setSecretCodeEditUnlocked(nowUnlocked);
          setSecretCodeEditUnlockedUntil(Number(data.secretCodeEditUnlockedUntil || 0));
          setSecretCodeApprovalPending(Boolean(data.secretCodeApprovalPending));
          setLogs(Array.isArray(data.logs) ? data.logs : []);
          if (nowUnlocked) {
            setStatusMsg({
              type: 'success',
              text: '🔓 Approved! 1-Time Edit is now UNLOCKED — enter your new Secret Admin Access Code and click Update Code.',
            });
          } else if (!silent) {
            setStatusMsg({
              type: 'error',
              text: data.secretCodeApprovalPending
                ? `⏳ Still waiting for approval in ${data.secretCodeApproverEmail || 'grouptechla@gmail.com'} — open the email and tap Approve.`
                : '🔒 Locked — click "Request 1-Time Edit Approval" to send an approval email.',
            });
          }
        }
      } catch {
        // ignore transient poll errors
      } finally {
        if (!silent) setCheckingUnlockStatus(false);
      }
    },
    [token]
  );

  // Auto-check every 4 seconds while waiting for grouptechla@gmail.com approval
  useEffect(() => {
    if (!secretCodeApprovalPending || secretCodeEditUnlocked) return undefined;
    const timer = setInterval(() => {
      checkSecretUnlockStatus(true);
    }, 4000);
    return () => clearInterval(timer);
  }, [secretCodeApprovalPending, secretCodeEditUnlocked, checkSecretUnlockStatus]);

  const handleRequestSecretCodeUnlock = async () => {
    setRequestingSecretUnlock(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await fetch(`${API_BASE_URL}/auth/2fa/secret-code/request-unlock`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (res.ok) {
        setSecretCodeApprovalPending(true);
        setSecretCodeEditUnlocked(false);
        setStatusMsg({
          type: 'success',
          text: data.message || `📩 Approval email sent to ${secretCodeApproverEmail}!`,
        });
      } else {
        setStatusMsg({
          type: 'error',
          text: data.error || 'Failed to send approval request email.',
        });
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Network error sending approval email.' });
    } finally {
      setRequestingSecretUnlock(false);
    }
  };

  const handleSave = async (e, overrideEnabled) => {
    if (e) e.preventDefault();
    setSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const payload = {
        ...form,
        enabled: overrideEnabled !== undefined ? overrideEnabled : form.enabled,
        adminEmails: form.adminEmails.map((em) => em.trim()).filter(Boolean),
        adminPhones: form.adminPhones
          .map((p, idx) => ({
            label: (p.label || `Admin ${idx + 1}`).trim(),
            phone: (p.phone || '').trim(),
            callMeBotKey: (p.callMeBotKey || '').trim(),
            telegramChatId: (p.telegramChatId || '').trim(),
          }))
          .filter((p) => p.phone || p.telegramChatId),
      };

      const res = await fetch(`${API_BASE_URL}/auth/2fa/config`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        const changedCode = Boolean(form.newSecretAdminCode && form.newSecretAdminCode.trim());
        const changedApprover =
          String(form.secretCodeApproverEmail || '').trim().toLowerCase() !==
          String(secretCodeApproverEmail || '').trim().toLowerCase();
        setForm((prev) => ({
          ...prev,
          enabled: Boolean(data.enabled),
          adminEmails: data.adminEmails?.length ? data.adminEmails : [''],
          adminPhones: data.adminPhones?.length
            ? data.adminPhones
            : [{ label: 'Admin 1', phone: '', callMeBotKey: '', telegramChatId: '' }],
          smtpPass: data.smtpPassMasked || '',
          telegramBotToken: data.telegramBotTokenMasked || '',
          notifyApiKey: data.notifyApiKeyMasked || '',
          textLkApiToken: data.textLkApiTokenMasked || '',
          newSecretAdminCode: '',
          blockAdminEmailLogin: Boolean(data.blockAdminEmailLogin),
          secretCodeApproverEmail: data.secretCodeApproverEmail || 'grouptechla@gmail.com',
        }));
        setHasSecretAdminCode(Boolean(data.hasSecretAdminCode));
        setSecretCodeApproverEmail(data.secretCodeApproverEmail || 'grouptechla@gmail.com');
        setSecretCodeEditUnlocked(Boolean(data.secretCodeEditUnlocked));
        setSecretCodeEditUnlockedUntil(Number(data.secretCodeEditUnlockedUntil || 0));
        setSecretCodeApprovalPending(Boolean(data.secretCodeApprovalPending));
        setBackupCodesRemaining(Number(data.backupCodesRemaining) || 0);
        setLogs(Array.isArray(data.logs) ? data.logs : []);
        setStatusMsg({
          type: 'success',
          text:
            changedCode || changedApprover
              ? `✅ ${changedApprover ? `Official Approver Email updated to ${data.secretCodeApproverEmail}` : 'New Secret Admin Access Code updated'} & saved! 1-Time Edit has now automatically re-locked 🔒`
              : data.enabled
              ? '✅ Admin 2-Step Verification saved & ACTIVE! All Admin logins now require a 6-digit code.'
              : '✅ 2FA settings saved (currently OFF — test OTP delivery first, then toggle ON!).',
        });
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Failed to save 2FA settings' });
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Network error saving 2FA settings.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestOtp = async () => {
    setTesting(true);
    setTestResult(null);
    setStatusMsg({ type: '', text: '' });
    try {
      // Save current form first (keeping current enabled state) so test uses latest emails/phones/SMTP
      const savePayload = {
        ...form,
        adminEmails: form.adminEmails.map((em) => em.trim()).filter(Boolean),
        adminPhones: form.adminPhones
          .map((p, idx) => ({
            label: (p.label || `Admin ${idx + 1}`).trim(),
            phone: (p.phone || '').trim(),
            callMeBotKey: (p.callMeBotKey || '').trim(),
            telegramChatId: (p.telegramChatId || '').trim(),
          }))
          .filter((p) => p.phone || p.telegramChatId),
      };
      const saveRes = await fetch(`${API_BASE_URL}/auth/2fa/config`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(savePayload),
      });
      if (!saveRes.ok) {
        const errData = await saveRes.json().catch(() => ({}));
        setStatusMsg({ type: 'error', text: errData.error || 'Save settings before testing.' });
        return;
      }

      const res = await fetch(`${API_BASE_URL}/auth/2fa/test`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setTestResult(data);
        setStatusMsg({
          type: data.totalSent > 0 ? 'success' : 'error',
          text: data.message,
        });
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Test OTP failed' });
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Network error sending test OTP.' });
    } finally {
      setTesting(false);
    }
  };

  const handleGenerateBackupCodes = async () => {
    if (
      backupCodesRemaining > 0 &&
      !window.confirm('Generate 6 new Emergency Backup Codes? Previous unused backup codes will stop working.')
    ) {
      return;
    }
    setGeneratingBackup(true);
    try {
      const res = await fetch(`${API_BASE_URL}/auth/2fa/backup-codes`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setFreshBackupCodes(Array.isArray(data.codes) ? data.codes : []);
        setBackupCodesRemaining(Number(data.backupCodesRemaining) || 6);
        setStatusMsg({ type: 'success', text: `🔑 ${data.message}` });
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Failed to generate backup codes' });
      }
    } finally {
      setGeneratingBackup(false);
    }
  };

  const handleDetectTelegramChats = async () => {
    setDetectingTg(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await fetch(`${API_BASE_URL}/auth/2fa/telegram-detect`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ telegramBotToken: form.telegramBotToken }),
      });
      const data = await res.json();
      if (res.ok) {
        setDetectedTgChats(Array.isArray(data.chats) ? data.chats : []);
        setStatusMsg({
          type: (data.chats || []).length > 0 ? 'success' : 'error',
          text: data.message,
        });
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Failed to detect Telegram chats' });
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Network error contacting Telegram Bot API.' });
    } finally {
      setDetectingTg(false);
    }
  };

  const applySmtpPreset = (preset) => {
    if (preset === 'gmail') {
      setForm((prev) => ({
        ...prev,
        smtpHost: 'smtp.gmail.com',
        smtpPort: 465,
        smtpSecure: true,
      }));
    } else if (preset === 'cpanel') {
      setForm((prev) => ({
        ...prev,
        smtpHost: 'mail.techla.lk',
        smtpPort: 465,
        smtpSecure: true,
      }));
    }
  };

  if (loading) {
    return (
      <div className="p-10 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-center text-sm text-slate-400">
        Loading Admin 2-Step Verification settings...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* 1. MASTER STATUS BANNER & ON/OFF SWITCH */}
      <div
        className={`p-5 sm:p-6 rounded-3xl border flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
          form.enabled
            ? 'bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-cyan-500/15 border-emerald-500/35'
            : 'bg-white dark:bg-[#071126] border-slate-200 dark:border-white/10 shadow-sm'
        }`}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-md ${
              form.enabled
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
            }`}
          >
            <i className="fa-solid fa-shield-halved text-xl" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading font-black text-base sm:text-lg text-slate-900 dark:text-white">
                Admin 2-Step Verification (Multi-Admin OTP)
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                  form.enabled
                    ? 'bg-emerald-600 text-white'
                    : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                }`}
              >
                {form.enabled ? 'ACTIVE — PROTECTED' : 'CURRENTLY OFF'}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 max-w-2xl">
              When ON, anyone logging into the TECHLA Admin Dashboard (Email/Password OR Google) must enter a <strong>6-digit verification code</strong> sent simultaneously to <strong>ALL Admin Phone Numbers &amp; ALL Admin Emails</strong> below.
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/80 dark:bg-[#050813]/80 border border-slate-200 dark:border-white/10 cursor-pointer shrink-0 select-none">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => setForm((prev) => ({ ...prev, enabled: e.target.checked }))}
            className="w-5 h-5 accent-emerald-600 cursor-pointer"
          />
          <div className="text-xs">
            <span className="font-black text-slate-900 dark:text-white block">
              {form.enabled ? '2FA Protection ON' : 'Enable 2FA Protection'}
            </span>
            <span className="text-[10px] text-slate-500">Test OTP before saving ON</span>
          </div>
        </label>
      </div>

      {/* Feedback Banner */}
      {statusMsg.text && (
        <div
          className={`p-4 rounded-2xl text-xs font-bold border flex items-center justify-between gap-2 ${
            statusMsg.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
          }`}
        >
          <span>{statusMsg.text}</span>
          <button
            type="button"
            onClick={() => setStatusMsg({ type: '', text: '' })}
            className="opacity-70 hover:opacity-100"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
      )}

      {/* 1.5 STEALTH ADMIN ACCESS CODE (REPLACE admin@techla.lk WITH SECRET CODE) */}
      <div className="p-6 rounded-3xl bg-white dark:bg-[#071126] border border-indigo-500/30 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-heading font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                <i className="fa-solid fa-user-secret text-indigo-500" />
                <span>Stealth Admin Access Code (Hide admin@techla.lk Login)</span>
              </h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                  hasSecretAdminCode
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                }`}
              >
                {hasSecretAdminCode ? 'Secret Code Active' : 'Not Set Yet'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Set a secret non-email code (e.g. <code className="font-bold text-indigo-600 dark:text-cyan-400">TX-9482-PRO</code>). Type that secret code directly into the normal <strong>Email Address</strong> box + your Admin password to sign in — nobody will ever suspect a secret code is used instead of an email!
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start text-xs">
          <div className="md:col-span-6 space-y-2.5">
            {hasSecretAdminCode && !secretCodeEditUnlocked ? (
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-indigo-500/30 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <i className="fa-solid fa-lock text-indigo-500" />
                    <span>Secret Code Edit Locked (1-Time Approval Gate)</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/15 text-amber-700 dark:text-amber-300">
                    LOCKED
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  To change the <strong>Secret Admin Access Code</strong>, an approval request must first be approved from{' '}
                  <strong className="text-indigo-600 dark:text-cyan-400">{secretCodeApproverEmail}</strong>. Once approved, editing unlocks for <strong>1 time only</strong> and auto-locks again!
                  <span className="block mt-1 opacity-85">
                    Want to change the Official Approval Email? Go to <strong>Settings &amp; Password → Official Security Approval Email</strong> (verified with a 6-digit 2FA code).
                  </span>
                </p>

                {secretCodeApprovalPending ? (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-[11px] font-semibold space-y-2">
                    <div className="flex items-center gap-1.5">
                      <i className="fa-solid fa-hourglass-half animate-pulse" />
                      <span>
                        Approval email sent to <strong>{secretCodeApproverEmail}</strong> — tap <strong>Approve</strong> in that email! (Auto-checking...)
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={checkingUnlockStatus}
                        onClick={() => checkSecretUnlockStatus(false)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[11px] flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <i className={`fa-solid ${checkingUnlockStatus ? 'fa-spinner fa-spin' : 'fa-rotate'}`} />
                        <span>Check Approval Status</span>
                      </button>
                      <button
                        type="button"
                        disabled={requestingSecretUnlock}
                        onClick={handleRequestSecretCodeUnlock}
                        className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 text-slate-800 dark:text-white font-bold text-[11px] disabled:opacity-50"
                      >
                        {requestingSecretUnlock ? 'Sending...' : 'Resend Approval Email'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={requestingSecretUnlock}
                    onClick={handleRequestSecretCodeUnlock}
                    className="w-full px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 transition-all"
                  >
                    <i className={`fa-solid ${requestingSecretUnlock ? 'fa-spinner fa-spin' : 'fa-envelope-open-text'}`} />
                    <span>
                      {requestingSecretUnlock
                        ? `Sending approval email to ${secretCodeApproverEmail}...`
                        : `Request 1-Time Edit Approval (${secretCodeApproverEmail})`}
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <div>
                {hasSecretAdminCode && secretCodeEditUnlocked && (
                  <div className="mb-2 p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5">
                      <i className="fa-solid fa-lock-open" />
                      <span>1-Time Edit UNLOCKED — Auto-locks immediately after 1 update!</span>
                    </span>
                    {secretCodeEditUnlockedUntil > Date.now() && (
                      <span className="text-[10px] opacity-80 shrink-0">
                        ~{Math.max(1, Math.ceil((secretCodeEditUnlockedUntil - Date.now()) / 60000))}m left
                      </span>
                    )}
                  </div>
                )}
                <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                  {hasSecretAdminCode
                    ? 'Enter New Secret Admin Access Code (1-Time Unlocked)'
                    : 'Create Secret Admin Access Code (Min 4 chars, no "@")'}
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showSecretCodeInput ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={form.newSecretAdminCode || ''}
                      onChange={(e) => setForm({ ...form, newSecretAdminCode: e.target.value })}
                      placeholder="Type new secret code (e.g. TX-9482-PRO)"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-white dark:bg-white/5 border border-emerald-400 dark:border-emerald-500/40 font-bold text-slate-900 dark:text-white placeholder:text-slate-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSecretCodeInput((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                      title={showSecretCodeInput ? 'Hide code' : 'Show code'}
                    >
                      <i className={`fa-solid ${showSecretCodeInput ? 'fa-eye-slash' : 'fa-eye'}`} />
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={
                      saving ||
                      (!form.newSecretAdminCode?.trim() &&
                        String(form.secretCodeApproverEmail || '').trim().toLowerCase() ===
                          String(secretCodeApproverEmail || '').trim().toLowerCase())
                    }
                    onClick={(e) => handleSave(e)}
                    className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shrink-0 shadow-sm disabled:opacity-40 transition-all"
                  >
                    {hasSecretAdminCode ? 'Save & Re-Lock' : 'Set Code'}
                  </button>
                </div>

                {/* Official Approver Email (editable during 1-time unlock or first setup) */}
                <div className="mt-3 pt-3 border-t border-slate-200 dark:border-white/10">
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Official Approval Email (Receives 1-Time Unlock Requests)
                  </label>
                  <input
                    type="email"
                    value={form.secretCodeApproverEmail || ''}
                    onChange={(e) => setForm({ ...form, secretCodeApproverEmail: e.target.value })}
                    placeholder="grouptechla@gmail.com"
                    className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-white/5 border border-indigo-300 dark:border-white/15 font-bold text-slate-900 dark:text-white placeholder:text-slate-400"
                  />
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                    Future Secret Code edit requests will be sent to this official email.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="md:col-span-6">
            <label
              className={`flex items-start gap-2.5 p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/25 select-none ${
                hasSecretAdminCode && form.blockAdminEmailLogin && !secretCodeEditUnlocked
                  ? 'opacity-80 cursor-not-allowed'
                  : 'cursor-pointer'
              }`}
            >
              <input
                type="checkbox"
                checked={Boolean(form.blockAdminEmailLogin)}
                disabled={hasSecretAdminCode && form.blockAdminEmailLogin && !secretCodeEditUnlocked}
                onChange={(e) => setForm({ ...form, blockAdminEmailLogin: e.target.checked })}
                className="w-4 h-4 mt-0.5 accent-indigo-600 cursor-pointer shrink-0 disabled:cursor-not-allowed"
              />
              <div>
                <span className="font-extrabold text-slate-900 dark:text-white block">
                  🔒 Block admin@techla.lk Email Login (Secret Code ONLY)
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                  Anyone trying <code>admin@techla.lk</code> gets &quot;Invalid email or password&quot;. Only your Secret Access Code + Password works!
                  {hasSecretAdminCode && form.blockAdminEmailLogin && !secretCodeEditUnlocked
                    ? ` (Requires ${secretCodeApproverEmail} approval to disable)`
                    : ''}
                </span>
              </div>
            </label>
          </div>
        </div>
      </div>

      {/* 2. RECIPIENTS: ADMIN EMAILS & ADMIN PHONE NUMBERS (UNLIMITED ADD/EDIT/DELETE) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Admin Emails */}
        <div className="p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-heading font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                <i className="fa-solid fa-envelope-circle-check text-techla-500" />
                <span>Admin Verification Emails</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                All emails listed here receive the 6-digit OTP whenever anyone tries to log into Admin.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, adminEmails: [...prev.adminEmails, ''] }))}
              className="px-3 py-1.5 rounded-xl bg-techla-500/10 hover:bg-techla-500/20 text-techla-600 dark:text-cyan-400 font-extrabold text-xs flex items-center gap-1 shrink-0"
            >
              <i className="fa-solid fa-plus text-[10px]" />
              <span>Add Email</span>
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            {form.adminEmails.map((em, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="w-8 h-10 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-[11px] font-black text-slate-500 flex items-center justify-center shrink-0">
                  #{idx + 1}
                </span>
                <input
                  type="email"
                  value={em}
                  onChange={(e) => {
                    const next = form.adminEmails.map((item, i) => (i === idx ? e.target.value : item));
                    setForm((prev) => ({ ...prev, adminEmails: next }));
                  }}
                  placeholder={idx === 0 ? 'admin1@gmail.com' : 'admin2@gmail.com'}
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                />
                {form.adminEmails.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        adminEmails: prev.adminEmails.filter((_, i) => i !== idx),
                      }))
                    }
                    title="Remove email"
                    className="w-10 h-10 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 flex items-center justify-center shrink-0"
                  >
                    <i className="fa-solid fa-trash-can text-xs" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Admin Phone Numbers */}
        <div className="p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-heading font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                <i className="fa-solid fa-mobile-screen-button text-emerald-500" />
                <span>Admin Verification Phone Numbers</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Both Admins&apos; numbers receive the login OTP via SMS / WhatsApp simultaneously.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  adminPhones: [
                    ...prev.adminPhones,
                    { label: `Admin ${prev.adminPhones.length + 1}`, phone: '', callMeBotKey: '', telegramChatId: '' },
                  ],
                }))
              }
              className="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-extrabold text-xs flex items-center gap-1 shrink-0"
            >
              <i className="fa-solid fa-plus text-[10px]" />
              <span>Add Phone</span>
            </button>
          </div>

          <div className="space-y-3 text-xs">
            {form.adminPhones.map((item, idx) => (
              <div
                key={idx}
                className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={item.label || ''}
                    onChange={(e) => {
                      const next = form.adminPhones.map((p, i) =>
                        i === idx ? { ...p, label: e.target.value } : p
                      );
                      setForm((prev) => ({ ...prev, adminPhones: next }));
                    }}
                    placeholder={`Admin ${idx + 1}`}
                    className="w-28 px-3 py-2 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 font-bold text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    value={item.phone || ''}
                    onChange={(e) => {
                      const next = form.adminPhones.map((p, i) =>
                        i === idx ? { ...p, phone: e.target.value } : p
                      );
                      setForm((prev) => ({ ...prev, adminPhones: next }));
                    }}
                    placeholder="+94 75 640 4100"
                    className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 font-semibold text-slate-900 dark:text-white"
                  />
                  {form.adminPhones.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          adminPhones: prev.adminPhones.filter((_, i) => i !== idx),
                        }))
                      }
                      title="Remove number"
                      className="w-9 h-9 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 flex items-center justify-center shrink-0"
                    >
                      <i className="fa-solid fa-trash-can text-xs" />
                    </button>
                  )}
                </div>

                {form.smsProvider === 'telegram' && (
                  <div>
                    <input
                      type="text"
                      value={item.telegramChatId || ''}
                      onChange={(e) => {
                        const next = form.adminPhones.map((p, i) =>
                          i === idx ? { ...p, telegramChatId: e.target.value } : p
                        );
                        setForm((prev) => ({ ...prev, adminPhones: next }));
                      }}
                      placeholder="Telegram Chat ID for this Admin (use Auto-Detect button below!)"
                      className="w-full px-3 py-2 rounded-xl bg-sky-500/5 border border-sky-500/30 text-[11px] font-semibold text-slate-900 dark:text-white"
                    />
                  </div>
                )}

                {form.smsProvider === 'callmebot' && (
                  <div>
                    <input
                      type="text"
                      value={item.callMeBotKey || ''}
                      onChange={(e) => {
                        const next = form.adminPhones.map((p, i) =>
                          i === idx ? { ...p, callMeBotKey: e.target.value } : p
                        );
                        setForm((prev) => ({ ...prev, adminPhones: next }));
                      }}
                      placeholder="CallMeBot Free WhatsApp API Key for this phone (e.g. 1234567)"
                      className="w-full px-3 py-2 rounded-xl bg-emerald-500/5 border border-emerald-500/25 text-[11px] text-slate-900 dark:text-white"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3. DELIVERY GATEWAYS: EMAIL SMTP & PHONE SMS/WHATSAPP */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Email SMTP Card */}
        <div className="p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-heading font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                <i className="fa-solid fa-paper-plane text-blue-500" />
                <span>Email OTP Sender (SMTP — 100% Free)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Use Gmail (with 16-digit App Password) or cPanel Webmail (`support@techla.lk`).
              </p>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => applySmtpPreset('gmail')}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-techla-600 hover:text-white text-[10px] font-extrabold transition-colors"
              >
                Gmail Preset
              </button>
              <button
                type="button"
                onClick={() => applySmtpPreset('cpanel')}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-techla-600 hover:text-white text-[10px] font-extrabold transition-colors"
              >
                cPanel Mail
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                SMTP Host
              </label>
              <input
                type="text"
                value={form.smtpHost}
                onChange={(e) => setForm({ ...form, smtpHost: e.target.value })}
                placeholder="smtp.gmail.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
            </div>
            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                Port
              </label>
              <input
                type="number"
                value={form.smtpPort}
                onChange={(e) => {
                  const port = Number(e.target.value) || 465;
                  setForm({ ...form, smtpPort: port, smtpSecure: port === 465 });
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                Sender Email Account (Gmail or support@techla.lk)
              </label>
              <input
                type="email"
                value={form.smtpUser}
                onChange={(e) => setForm({ ...form, smtpUser: e.target.value })}
                placeholder="yourgmail@gmail.com or support@techla.lk"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                SMTP / Gmail 16-Digit App Password
              </label>
              <input
                type="password"
                value={form.smtpPass}
                onChange={(e) => setForm({ ...form, smtpPass: e.target.value })}
                placeholder="xxxx xxxx xxxx xxxx (from Google Account → Security → App Passwords)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
            </div>
          </div>
        </div>

        {/* Phone SMS / WhatsApp Gateway Card */}
        <div className="p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
          <div>
            <h3 className="font-heading font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
              <i className="fa-solid fa-comment-sms text-emerald-500" />
              <span>Phone OTP Gateway (SMS / Free WhatsApp)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose how the 6-digit OTP is delivered to both Admins&apos; Sri Lankan phone numbers.
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                Delivery Channel for Admin Phones
              </label>
              <select
                value={form.smsProvider}
                onChange={(e) => setForm({ ...form, smsProvider: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-bold text-slate-900 dark:text-white"
              >
                <option value="none" className="bg-white dark:bg-[#071126]">None (Email OTP Only)</option>
                <option value="telegram" className="bg-white dark:bg-[#071126]">FREE Telegram Bot OTP (Official • 0.5s Instant — Recommended!)</option>
                <option value="notifylk" className="bg-white dark:bg-[#071126]">Notify.lk SMS (Sri Lanka — Dialog/Mobitel/Hutch)</option>
                <option value="textlk" className="bg-white dark:bg-[#071126]">Text.lk SMS (Sri Lanka)</option>
                <option value="callmebot" className="bg-white dark:bg-[#071126]">CallMeBot WhatsApp (Free Unofficial)</option>
                <option value="webhook" className="bg-white dark:bg-[#071126]">Custom SMS / WhatsApp Webhook (Make.com / n8n)</option>
              </select>
            </div>

            {form.smsProvider === 'telegram' && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/30 text-[11px] text-sky-900 dark:text-sky-200 space-y-1">
                  <p className="font-black">100% Free Forever — Official Telegram Bot Setup (1 min):</p>
                  <p>1. Open Telegram → search <strong>@BotFather</strong> → send <code>/newbot</code> → copy the <strong>Bot Token</strong>.</p>
                  <p>2. Paste Bot Token below → open your new bot link on <strong>Admin 1 &amp; Admin 2 phones</strong> and tap <strong>Start</strong>.</p>
                  <p>3. Click <strong>Auto-Detect Chat IDs</strong> below to assign both phones in 1 click!</p>
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Telegram Bot Token (from @BotFather)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={form.telegramBotToken}
                      onChange={(e) => setForm({ ...form, telegramBotToken: e.target.value })}
                      placeholder="1234567890:AAHxxxxxxxxxxxxxxxxxxxxxxxx"
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                    />
                    <button
                      type="button"
                      disabled={detectingTg}
                      onClick={handleDetectTelegramChats}
                      className="px-3.5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-extrabold text-[11px] flex items-center gap-1.5 shrink-0 shadow-sm disabled:opacity-50"
                    >
                      <i className={`fa-solid ${detectingTg ? 'fa-spinner fa-spin' : 'fa-magnifying-glass'}`} />
                      <span>{detectingTg ? 'Checking...' : 'Auto-Detect Chat IDs'}</span>
                    </button>
                  </div>
                </div>

                {detectedTgChats.length > 0 && (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-sky-600 dark:text-sky-400 block">
                      Detected Telegram Chats — Click to Assign:
                    </span>
                    {detectedTgChats.map((ch) => (
                      <div
                        key={ch.chatId}
                        className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10"
                      >
                        <div className="text-[11px]">
                          <strong className="text-slate-900 dark:text-white">{ch.name}</strong>{' '}
                          <span className="text-slate-400">{ch.username}</span>
                          <span className="ml-2 font-tech text-sky-600 dark:text-sky-400 font-bold">
                            ID: {ch.chatId}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {form.adminPhones.map((ap, aIdx) => (
                            <button
                              key={aIdx}
                              type="button"
                              onClick={() => {
                                const next = form.adminPhones.map((p, i) =>
                                  i === aIdx ? { ...p, telegramChatId: ch.chatId } : p
                                );
                                setForm((prev) => ({ ...prev, adminPhones: next }));
                              }}
                              className="px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-600 text-sky-700 dark:text-sky-300 hover:text-white font-bold text-[10px] transition-colors"
                            >
                              Set {ap.label || `Admin ${aIdx + 1}`}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {form.smsProvider === 'callmebot' && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-800 dark:text-emerald-300 space-y-1">
                <p className="font-black">100% Free WhatsApp OTP Setup (15 seconds per Admin phone):</p>
                <p>1. Save phone <strong>+34 644 45 70 57</strong> in WhatsApp contacts.</p>
                <p>2. Send WhatsApp message: <code>I allow callmebot to send me messages</code></p>
                <p>3. CallMeBot replies immediately with your free API key — paste it under each Admin&apos;s phone number above!</p>
              </div>
            )}

            {form.smsProvider === 'notifylk' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">Notify.lk User ID</label>
                  <input
                    type="text"
                    value={form.notifyUserId}
                    onChange={(e) => setForm({ ...form, notifyUserId: e.target.value })}
                    placeholder="e.g. 24581"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">Sender ID</label>
                  <input
                    type="text"
                    value={form.notifySenderId}
                    onChange={(e) => setForm({ ...form, notifySenderId: e.target.value })}
                    placeholder="NotifyDEMO or TECHLA"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">Notify.lk API Key</label>
                  <input
                    type="password"
                    value={form.notifyApiKey}
                    onChange={(e) => setForm({ ...form, notifyApiKey: e.target.value })}
                    placeholder="Paste your Notify.lk API Key"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                  />
                </div>
              </div>
            )}

            {form.smsProvider === 'textlk' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">Text.lk Sender ID</label>
                  <input
                    type="text"
                    value={form.textLkSenderId}
                    onChange={(e) => setForm({ ...form, textLkSenderId: e.target.value })}
                    placeholder="TECHLA"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">OTP Expiry (Minutes)</label>
                  <input
                    type="number"
                    min={2}
                    max={15}
                    value={form.codeExpiryMinutes}
                    onChange={(e) => setForm({ ...form, codeExpiryMinutes: Number(e.target.value) || 5 })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">Text.lk API Token</label>
                  <input
                    type="password"
                    value={form.textLkApiToken}
                    onChange={(e) => setForm({ ...form, textLkApiToken: e.target.value })}
                    placeholder="Paste your Text.lk API Bearer Token"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                  />
                </div>
              </div>
            )}

            {form.smsProvider === 'webhook' && (
              <div>
                <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                  SMS / WhatsApp Webhook URL (Make.com / n8n)
                </label>
                <input
                  type="url"
                  value={form.smsWebhookUrl}
                  onChange={(e) => setForm({ ...form, smsWebhookUrl: e.target.value })}
                  placeholder="https://hook.eu1.make.com/..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. PRIMARY ACTION BAR: SAVE + SEND TEST OTP */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-3 rounded-2xl bg-gradient-to-r from-techla-600 to-blue-600 hover:from-techla-500 hover:to-blue-500 text-white font-extrabold text-xs sm:text-sm shadow-lg flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
        >
          <i className={`fa-solid ${saving ? 'fa-spinner fa-spin' : 'fa-floppy-disk'}`} />
          <span>{saving ? 'Saving Settings...' : 'Save 2FA Security Settings'}</span>
        </button>

        <button
          type="button"
          disabled={testing || saving}
          onClick={handleSendTestOtp}
          className="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm shadow-md flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
        >
          <i className={`fa-solid ${testing ? 'fa-spinner fa-spin' : 'fa-vial-circle-check'}`} />
          <span>{testing ? 'Sending Test OTP...' : 'Send Test OTP to All Admins'}</span>
        </button>
      </div>

      {/* Live Test Delivery Breakdown */}
      {testResult && (
        <div className="p-5 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 space-y-3 text-xs">
          <div className="font-black text-slate-900 dark:text-white flex items-center gap-2">
            <i className="fa-solid fa-clipboard-check text-techla-500" />
            <span>Test OTP Delivery Report (Test Code: {testResult.testCode})</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(testResult.emailResults || []).map((r, i) => (
              <div
                key={`em_${i}`}
                className={`p-3 rounded-xl border ${
                  r.ok
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
                }`}
              >
                <strong>{r.ok ? '✅' : '❌'} Email: {r.target}</strong>
                <div className="text-[11px] opacity-85 mt-0.5">{r.message}</div>
              </div>
            ))}
            {(testResult.phoneResults || []).map((r, i) => (
              <div
                key={`ph_${i}`}
                className={`p-3 rounded-xl border ${
                  r.ok
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
                }`}
              >
                <strong>{r.ok ? '✅' : '❌'} Phone ({r.label}): {r.target}</strong>
                <div className="text-[11px] opacity-85 mt-0.5">{r.message}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. EMERGENCY BACKUP CODES & AUDIT LOG */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Emergency Backup Codes */}
        <div className="p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-heading font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                <i className="fa-solid fa-key text-amber-500" />
                <span>Emergency Backup Recovery Codes</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Single-use recovery codes so you can NEVER be locked out if SMS/Email is down. Remaining: <strong>{backupCodesRemaining}</strong>
              </p>
            </div>
            <button
              type="button"
              disabled={generatingBackup}
              onClick={handleGenerateBackupCodes}
              className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500 text-amber-800 dark:text-amber-300 hover:text-slate-950 font-extrabold text-xs shrink-0 transition-colors"
            >
              {generatingBackup ? 'Generating...' : 'Generate 6 Codes'}
            </button>
          </div>

          {freshBackupCodes.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-amber-800 dark:text-amber-300">
                <span>⚠️ Save these codes safely now (shown only once!):</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(freshBackupCodes.join('\n'));
                    setCopiedBackup(true);
                    setTimeout(() => setCopiedBackup(false), 2000);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-black text-[10px]"
                >
                  {copiedBackup ? 'Copied!' : 'Copy All'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {freshBackupCodes.map((c) => (
                  <div
                    key={c}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-[#050813] border border-amber-500/30 text-center font-tech font-black text-xs text-slate-900 dark:text-white tracking-wider"
                  >
                    {c}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Recent 2FA Security Audit Log */}
        <div className="p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-3">
          <h3 className="font-heading font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
            <i className="fa-solid fa-clock-rotate-left text-techla-500" />
            <span>Recent Admin 2FA Activity</span>
          </h3>
          {logs.length === 0 ? (
            <p className="text-xs text-slate-400">No 2FA security events recorded yet.</p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1 text-xs">
              {logs.map((lg, i) => (
                <div
                  key={i}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-black text-slate-800 dark:text-white">{lg.event}</span>
                    <span className="text-slate-500 ml-2">{lg.loginEmail}</span>
                    {lg.emailsSent !== undefined && (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 ml-2">
                        ({lg.emailsSent} email, {lg.phonesSent} phone)
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {lg.timestamp ? new Date(lg.timestamp).toLocaleString() : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </form>
  );
}
