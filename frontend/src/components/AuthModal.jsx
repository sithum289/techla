import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import {
  isValidEmail,
  isValidSriLankanPhone,
  isValidName,
  isValidPassword,
  cleanPhone,
} from '../utils/validators';

const GOOGLE_CLIENT_ID = '996050949395-spfcg1ku7llkdcpo1favluca81tn5liu.apps.googleusercontent.com';

export default function AuthModal() {
  const {
    isAuthModalOpen,
    setIsAuthModalOpen,
    login,
    register,
    loginWithGoogle,
    verifyAdmin2FA,
    resendAdmin2FA,
  } = useAuth();
  const navigate = useNavigate();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [twoFactorChallenge, setTwoFactorChallenge] = useState(null);
  const [otpCode, setOtpCode] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);
  const googleBtnRef = useRef(null);

  // Reset 2FA state whenever modal closes
  useEffect(() => {
    if (!isAuthModalOpen) {
      setTwoFactorChallenge(null);
      setOtpCode('');
      setError('');
      setInfoMsg('');
      setSecondsLeft(0);
      setResendCooldown(0);
    }
  }, [isAuthModalOpen]);

  // Live countdown timer for 2FA code expiry & resend cooldown
  useEffect(() => {
    if (!twoFactorChallenge) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [twoFactorChallenge]);

  // Initialize Official Google One-Tap / Button
  useEffect(() => {
    if (!isAuthModalOpen || twoFactorChallenge) return;

    const handleGoogleResponse = async (response) => {
      try {
        setError('');
        setInfoMsg('');
        setLoading(true);
        const result = await loginWithGoogle(response.credential);
        if (result && result.requires2FA) {
          setTwoFactorChallenge(result);
          setSecondsLeft(Number(result.expiresInSeconds) || 300);
          setResendCooldown(30);
          setInfoMsg(result.message || 'Enter the 6-digit verification code sent to Admin phones & emails.');
          return;
        }
        if (result && result.role === 'ADMIN') {
          navigate('/admin');
        }
      } catch (err) {
        setError(err.message || 'Google sign-in failed');
      } finally {
        setLoading(false);
      }
    };

    const initializeGsi = () => {
      if (window.google?.accounts?.id) {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: handleGoogleResponse,
        });

        if (googleBtnRef.current) {
          googleBtnRef.current.innerHTML = '';
          window.google.accounts.id.renderButton(googleBtnRef.current, {
            theme: 'filled_blue',
            size: 'large',
            shape: 'pill',
            width: 320,
            text: isRegister ? 'signup_with' : 'signin_with',
          });
        }
      }
    };

    // If script already loaded
    if (window.google?.accounts?.id) {
      initializeGsi();
    } else {
      const timer = setInterval(() => {
        if (window.google?.accounts?.id) {
          clearInterval(timer);
          initializeGsi();
        }
      }, 300);
      return () => clearInterval(timer);
    }
  }, [isAuthModalOpen, isRegister, twoFactorChallenge]);

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const rawIdentifier = email.trim();
    if (isRegister) {
      const cleanEmail = rawIdentifier.toLowerCase();
      if (!isValidEmail(cleanEmail)) {
        setError('Please enter a valid email address (e.g. name@gmail.com).');
        return;
      }
      if (!isValidName(name)) {
        setError('Please enter your full name (at least 2 letters).');
        return;
      }
      if (!isValidSriLankanPhone(phone)) {
        setError('Please enter a valid Sri Lankan mobile number (e.g. 0771234567 or +94771234567).');
        return;
      }
      if (!isValidPassword(password)) {
        setError('Password must be at least 6 characters long.');
        return;
      }
    } else {
      // Allow either standard email OR Stealth Admin Access Code (never reveal code hint!)
      if (!rawIdentifier || rawIdentifier.length < 3) {
        setError('Please enter a valid email address.');
        return;
      }
      if (!password) {
        setError('Please enter your password.');
        return;
      }
    }

    setLoading(true);

    try {
      if (isRegister) {
        await register(rawIdentifier.toLowerCase(), password, name.trim(), cleanPhone(phone));
      } else {
        const result = await login(rawIdentifier, password);
        if (result && result.requires2FA) {
          setTwoFactorChallenge(result);
          setSecondsLeft(Number(result.expiresInSeconds) || 300);
          setResendCooldown(30);
          setOtpCode('');
          setInfoMsg(result.message || 'Enter the 6-digit verification code sent to Admin phones & emails.');
          return;
        }
        if (result && result.role === 'ADMIN') {
          navigate('/admin');
        }
      }
    } catch (err) {
      setError(err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!twoFactorChallenge?.challengeId) return;
    const cleaned = otpCode.trim();
    if (cleaned.length < 6) {
      setError('Please enter the 6-digit verification code (or 8-character Backup Code).');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const loggedUser = await verifyAdmin2FA(twoFactorChallenge.challengeId, cleaned);
      if (loggedUser && loggedUser.role === 'ADMIN') {
        navigate('/admin');
      }
    } catch (err) {
      setError(err.message || 'Invalid verification code');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!twoFactorChallenge?.challengeId || resendCooldown > 0) return;
    setError('');
    setLoading(true);
    try {
      const res = await resendAdmin2FA(twoFactorChallenge.challengeId);
      setSecondsLeft(Number(res.expiresInSeconds) || 300);
      setResendCooldown(30);
      setInfoMsg(res.message || 'New verification code sent to Admin emails & phone numbers.');
    } catch (err) {
      setError(err.message || 'Could not resend code');
    } finally {
      setLoading(false);
    }
  };

  const formatCountdown = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
        onClick={() => setIsAuthModalOpen(false)}
      />

      <div className="relative w-full max-w-md bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl z-10 animate-in fade-in zoom-in-95 duration-200">
        <button
          onClick={() => setIsAuthModalOpen(false)}
          className="absolute right-5 top-5 w-8 h-8 rounded-full bg-slate-100 dark:bg-white/5 text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center justify-center transition-colors"
        >
          <i className="fa-solid fa-xmark text-sm" />
        </button>

        <div className="text-center mb-6">
          <div className={`w-12 h-12 mx-auto rounded-2xl flex items-center justify-center text-xl mb-3 ${
            twoFactorChallenge
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
              : 'bg-techla-500/10 dark:bg-techla-500/20 text-techla-600 dark:text-cyan-400'
          }`}>
            <i className={twoFactorChallenge ? 'fa-solid fa-shield-halved' : isRegister ? 'fa-solid fa-user-plus' : 'fa-solid fa-lock'} />
          </div>
          <h3 className="text-2xl font-black text-slate-900 dark:text-white font-heading">
            {twoFactorChallenge
              ? 'Admin 2-Step Verification'
              : isRegister
              ? 'Create an Account'
              : 'Welcome Back'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {twoFactorChallenge
              ? 'Confirm the 6-digit security code sent to Admin phones & emails'
              : isRegister
              ? 'Join Techla for orders & warranty tracking'
              : 'Log in to track orders & manage your account'}
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs text-center font-semibold">
            {error}
          </div>
        )}

        {twoFactorChallenge ? (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            {infoMsg && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs leading-relaxed">
                {infoMsg}
              </div>
            )}

            {/* Show masked channels notified */}
            <div className="p-3 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-[11px] space-y-1.5">
              <div className="font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Security Code Sent To:
              </div>
              {(twoFactorChallenge.maskedEmails || []).length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-slate-700 dark:text-slate-200">
                  <i className="fa-solid fa-envelope text-techla-500" />
                  <span className="font-semibold">{twoFactorChallenge.maskedEmails.join(', ')}</span>
                </div>
              )}
              {(twoFactorChallenge.maskedPhones || []).length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-slate-700 dark:text-slate-200">
                  <i className="fa-solid fa-mobile-screen text-emerald-500" />
                  <span className="font-semibold">{twoFactorChallenge.maskedPhones.join(', ')}</span>
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  6-Digit Code (or Backup Code)
                </label>
                <span className={`text-[11px] font-bold ${secondsLeft > 30 ? 'text-techla-600 dark:text-cyan-400' : 'text-rose-500'}`}>
                  {secondsLeft > 0 ? `Expires in ${formatCountdown(secondsLeft)}` : 'Code expired'}
                </span>
              </div>
              <input
                type="text"
                autoFocus
                required
                maxLength={12}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.toUpperCase())}
                placeholder="123456"
                className="w-full px-4 py-3.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-300 dark:border-white/15 text-center text-2xl font-black tracking-[0.35em] font-tech text-slate-900 dark:text-white focus:outline-none focus:border-techla-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading || secondsLeft === 0}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-sm shadow-lg shadow-emerald-500/25 transition-all active:scale-95 disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Verify & Open Admin Panel'}
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => {
                  setTwoFactorChallenge(null);
                  setOtpCode('');
                  setError('');
                  setInfoMsg('');
                }}
                className="font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center gap-1"
              >
                <i className="fa-solid fa-arrow-left text-[10px]" />
                <span>Back</span>
              </button>

              <button
                type="button"
                disabled={loading || resendCooldown > 0}
                onClick={handleResendOtp}
                className="font-bold text-techla-600 dark:text-cyan-400 hover:underline disabled:opacity-50"
              >
                {resendCooldown > 0 ? `Resend Code (${resendCooldown}s)` : 'Resend Code'}
              </button>
            </div>
          </form>
        ) : (
          <>
        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Kasun Perera"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-techla-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0771234567"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-techla-500"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Email Address
            </label>
            <input
              type={isRegister ? 'email' : 'text'}
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@gmail.com"
              className="w-full px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-techla-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-techla-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-techla-600 to-blue-600 hover:from-techla-500 hover:to-blue-500 text-white font-bold text-sm shadow-lg shadow-techla-500/25 transition-all transform active:scale-95 disabled:opacity-50"
          >
            {loading ? 'Please wait...' : isRegister ? 'Register' : 'Sign In'}
          </button>
        </form>

        {/* Divider */}
        <div className="relative my-5">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-200 dark:border-white/10" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white dark:bg-[#071126] px-3 text-slate-400 font-bold tracking-wider">
              Or continue with
            </span>
          </div>
        </div>

        {/* Official Google Sign-In Button Container */}
        <div className="flex justify-center w-full min-h-[44px]">
          <div ref={googleBtnRef} className="flex justify-center" />
        </div>

        <div className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
          {isRegister ? (
            <p>
              Already have an account?{' '}
              <button
                onClick={() => {
                  setIsRegister(false);
                  setError('');
                }}
                className="font-bold text-techla-600 dark:text-cyan-400 hover:underline"
              >
                Sign In
              </button>
            </p>
          ) : (
            <p>
              Don't have an account?{' '}
              <button
                onClick={() => {
                  setIsRegister(true);
                  setError('');
                }}
                className="font-bold text-techla-600 dark:text-cyan-400 hover:underline"
              >
                Sign Up
              </button>
            </p>
          )}
        </div>
          </>
        )}
      </div>
    </div>
  );
}
