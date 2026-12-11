import React, { useState, useEffect, useCallback } from 'react';
import { API_BASE_URL } from '../constants/api';

export default function OfficialApprovalEmailCard({ token }) {
  const [loading, setLoading] = useState(true);
  const [currentEmail, setCurrentEmail] = useState('grouptechla@gmail.com');
  const [newEmail, setNewEmail] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifying, setVerifying] = useState(false);

  // Active 2FA challenge state
  const [challengeId, setChallengeId] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  const loadCurrentApprover = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/auth/2fa/config`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setCurrentEmail(data.secretCodeApproverEmail || 'grouptechla@gmail.com');
      }
    } catch {
      // keep default display
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadCurrentApprover();
  }, [loadCurrentApprover]);

  useEffect(() => {
    if (!challengeId || secondsLeft <= 0) return undefined;
    const t = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [challengeId, secondsLeft]);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    const clean = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setStatusMsg({ type: 'error', text: 'Please enter a valid new official email address.' });
      return;
    }
    if (clean === currentEmail.toLowerCase()) {
      setStatusMsg({ type: 'error', text: `${clean} is already your active Official Approval Email.` });
      return;
    }

    setSendingOtp(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await fetch(`${API_BASE_URL}/auth/2fa/approver-email/request-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ newEmail: clean }),
      });
      const data = await res.json();
      if (res.ok) {
        setChallengeId(data.challengeId);
        setPendingEmail(data.pendingNewEmail || clean);
        setOtpCode('');
        setSecondsLeft(Number(data.expiresInSeconds) || 300);
        setStatusMsg({
          type: 'success',
          text: data.message || `📩 6-digit 2FA code sent! Paste it below to confirm changing to ${clean}.`,
        });
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Failed to send 2FA verification code.' });
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Network error sending 2FA code.' });
    } finally {
      setSendingOtp(false);
    }
  };

  const handleConfirmChange = async (e) => {
    e.preventDefault();
    if (!otpCode.trim()) {
      setStatusMsg({ type: 'error', text: 'Please paste the 6-digit 2FA verification code.' });
      return;
    }

    setVerifying(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await fetch(`${API_BASE_URL}/auth/2fa/approver-email/confirm`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ challengeId, code: otpCode.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setCurrentEmail(data.secretCodeApproverEmail || pendingEmail);
        setNewEmail('');
        setChallengeId('');
        setPendingEmail('');
        setOtpCode('');
        setSecondsLeft(0);
        setStatusMsg({
          type: 'success',
          text: data.message || `✅ Official Approval Email updated!`,
        });
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Invalid 2FA verification code.' });
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Network error verifying 2FA code.' });
    } finally {
      setVerifying(false);
    }
  };

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="p-6 rounded-3xl bg-white dark:bg-[#071126] border border-indigo-500/30 shadow-sm space-y-4">
      <div>
        <h3 className="font-heading font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
          <i className="fa-solid fa-shield-halved text-indigo-500" />
          <span>Official Security Approval Email (2FA Locked)</span>
        </h3>
        <p className="text-xs text-slate-400 mt-0.5">
          All 1-Time Secret Admin Access Code edit approval requests are sent to this official email. Changing it requires a <strong>6-digit 2FA code</strong>.
        </p>
      </div>

      {/* Currently Active Official Email */}
      <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-between gap-2 text-xs">
        <div className="min-w-0">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-500 dark:text-indigo-300">
            Current Active Official Email
          </span>
          <span className="font-extrabold text-slate-900 dark:text-white break-all">
            {loading ? 'Loading...' : currentEmail}
          </span>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-indigo-600 text-white text-[10px] font-black uppercase tracking-wider shrink-0">
          2FA Protected
        </span>
      </div>

      {statusMsg.text && (
        <div
          className={`p-3 rounded-xl text-xs font-bold border ${
            statusMsg.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {!challengeId ? (
        <form onSubmit={handleRequestOtp} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
              New Official Approval Email
            </label>
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="e.g. grouptechla@gmail.com or owner@techla.lk"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-semibold text-slate-900 dark:text-white"
            />
          </div>

          <button
            type="submit"
            disabled={sendingOtp || !newEmail.trim()}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-bold text-xs shadow-md transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <i className={`fa-solid ${sendingOtp ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`} />
            <span>{sendingOtp ? 'Sending 2FA Code...' : 'Send 2FA Code to Change Official Email'}</span>
          </button>
        </form>
      ) : (
        <form onSubmit={handleConfirmChange} className="space-y-3 text-xs">
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 space-y-1">
            <div className="flex items-center justify-between gap-2 font-extrabold">
              <span>Pending Change → {pendingEmail}</span>
              <span className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-amber-500/20">
                {secondsLeft > 0 ? formatTimer(secondsLeft) : 'Expired'}
              </span>
            </div>
            <p className="text-[11px] opacity-90">
              Check your Admin Email / Telegram for the 6-digit 2FA verification code and paste it below to complete the email change.
            </p>
          </div>

          <div>
            <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
              Paste 6-Digit 2FA Verification Code *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              placeholder="123456"
              maxLength={12}
              className="w-full px-4 py-3 rounded-xl bg-white dark:bg-white/10 border-2 border-indigo-400 dark:border-indigo-500/50 text-center font-mono text-xl font-black tracking-[0.35em] text-slate-900 dark:text-white placeholder:tracking-normal placeholder:font-sans placeholder:text-sm"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={verifying || !otpCode.trim() || secondsLeft === 0}
              className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              <i className={`fa-solid ${verifying ? 'fa-spinner fa-spin' : 'fa-check-double'}`} />
              <span>{verifying ? 'Verifying...' : 'Confirm & Update Official Email'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setChallengeId('');
                setPendingEmail('');
                setOtpCode('');
                setStatusMsg({ type: '', text: '' });
              }}
              className="px-3.5 py-2.5 rounded-xl bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 font-bold text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
