import React, { useState, useEffect, useCallback } from 'react';
import { API_BASE_URL } from '../constants/api';

export default function AdminWhatsAppAI({ token }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [copiedKey, setCopiedKey] = useState('');

  const [config, setConfig] = useState({
    enabled: false,
    phoneNumberId: '',
    accessToken: '',
    hasAccessToken: false,
    verifyToken: '',
    voiceReplyEnabled: false,
    notifyTelegramOnOrder: true,
    defaultDeliveryFee: 500,
    courierName: 'Pronto Lanka',
    storeGreeting: '',
    customInstructions: '',
    hasGeminiKey: false,
  });

  // Live Simulator state
  const [simMessages, setSimMessages] = useState([
    {
      role: 'ai',
      text: 'Ayubowan! Mama TECHLA 24/7 WhatsApp AI Agent. Sinhala, Singlish, hari English walin product price / stock / delivery ahala balanna (e.g. "10000mAh power bank ekak kiyada? Kandy walata delivery puluwanda?")',
    },
  ]);
  const [simInput, setSimInput] = useState('');
  const [simBusy, setSimBusy] = useState(false);

  // Live WhatsApp Sessions
  const [sessions, setSessions] = useState([]);

  const webhookUrl = `${API_BASE_URL}/whatsapp/webhook`;

  const copyText = (key, value) => {
    if (!value) return;
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cfgRes, sessRes] = await Promise.all([
        fetch(`${API_BASE_URL}/whatsapp/config`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/whatsapp/sessions`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      if (cfgRes.ok) {
        const c = await cfgRes.json();
        setConfig({
          enabled: Boolean(c.enabled),
          phoneNumberId: c.phoneNumberId || '',
          accessToken: c.accessTokenMasked || '',
          hasAccessToken: Boolean(c.hasAccessToken),
          verifyToken: c.verifyToken || '',
          voiceReplyEnabled: Boolean(c.voiceReplyEnabled),
          notifyTelegramOnOrder: Boolean(c.notifyTelegramOnOrder),
          defaultDeliveryFee: Number(c.defaultDeliveryFee ?? 500),
          courierName: c.courierName || 'Pronto Lanka',
          storeGreeting: c.storeGreeting || '',
          customInstructions: c.customInstructions || '',
          hasGeminiKey: Boolean(c.hasGeminiKey),
        });
      }
      if (sessRes.ok) {
        const s = await sessRes.json();
        setSessions(Array.isArray(s.sessions) ? s.sessions : []);
      }
    } catch (err) {
      console.error('Load WhatsApp AI error:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) loadAll();
  }, [token, loadAll]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await fetch(`${API_BASE_URL}/whatsapp/config`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          enabled: config.enabled,
          phoneNumberId: config.phoneNumberId,
          accessToken: config.accessToken,
          voiceReplyEnabled: config.voiceReplyEnabled,
          notifyTelegramOnOrder: config.notifyTelegramOnOrder,
          defaultDeliveryFee: config.defaultDeliveryFee,
          courierName: config.courierName,
          storeGreeting: config.storeGreeting,
          customInstructions: config.customInstructions,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save settings');
      setFeedback({ type: 'success', text: 'WhatsApp 24/7 AI Agent settings saved!' });
      if (data.config) {
        setConfig((prev) => ({
          ...prev,
          enabled: Boolean(data.config.enabled),
          phoneNumberId: data.config.phoneNumberId || '',
          accessToken: data.config.accessTokenMasked || '',
          hasAccessToken: Boolean(data.config.hasAccessToken),
          verifyToken: data.config.verifyToken || prev.verifyToken,
        }));
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSimulateSend = async (customText) => {
    const text = String(customText !== undefined ? customText : simInput).trim();
    if (!text || simBusy) return;
    setSimInput('');
    const nextHistory = [...simMessages, { role: 'user', text }];
    setSimMessages(nextHistory);
    setSimBusy(true);
    try {
      const res = await fetch(`${API_BASE_URL}/whatsapp/simulate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: text,
          history: nextHistory.slice(-8),
          createRealOrder: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Simulation failed');
      setSimMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          text: data.replyText || '(No reply)',
          model: data.model,
        },
      ]);
    } catch (err) {
      setSimMessages((prev) => [
        ...prev,
        { role: 'ai', text: `⚠️ Error: ${err.message}` },
      ]);
    } finally {
      setSimBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-xs text-slate-400">
        Loading 24/7 WhatsApp AI Agent settings...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-cyan-500/10 border border-emerald-500/25 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30 shrink-0">
            <i className="fa-brands fa-whatsapp text-2xl" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading font-black text-base sm:text-lg text-slate-900 dark:text-white">
                24/7 WhatsApp AI Sales &amp; Order Agent
              </h2>
              <span
                className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                  config.enabled
                    ? 'bg-emerald-500 text-white'
                    : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                }`}
              >
                {config.enabled ? 'LIVE 24/7 ON' : 'PAUSED / SETUP MODE'}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 max-w-2xl">
              Understands <strong>Sinhala, Singlish &amp; English text + Sinhala Voice Notes</strong>, checks your live PostgreSQL stock &amp; prices, confirms orders directly in WhatsApp, saves them to <strong>Admin → Orders</strong>, and alerts Admins on Telegram.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold shrink-0">
          <span
            className={`px-3 py-1.5 rounded-xl border ${
              config.hasGeminiKey
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
            }`}
          >
            <i className="fa-solid fa-brain mr-1.5" />
            {config.hasGeminiKey ? 'Gemini AI Ready' : 'Missing Gemini Key'}
          </span>
          <span
            className={`px-3 py-1.5 rounded-xl border ${
              config.phoneNumberId && config.hasAccessToken
                ? 'bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
            }`}
          >
            <i className="fa-solid fa-plug mr-1.5" />
            {config.phoneNumberId && config.hasAccessToken ? 'Meta Cloud Connected' : 'Connect Meta API'}
          </span>
        </div>
      </div>

      {feedback.text && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold border flex items-center justify-between ${
            feedback.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback({ type: '', text: '' })}>
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEFT: Meta WhatsApp Cloud API Settings */}
        <form
          onSubmit={handleSave}
          className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-4 text-xs"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-white/10">
            <h3 className="font-heading font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <i className="fa-solid fa-sliders text-emerald-500" />
              <span>Meta WhatsApp Cloud API &amp; Bot Controls</span>
            </h3>
            <label className="inline-flex items-center gap-2 cursor-pointer font-extrabold text-emerald-600 dark:text-emerald-400">
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
                className="w-4 h-4 accent-emerald-500 rounded"
              />
              <span>Enable 24/7 Bot</span>
            </label>
          </div>

          {/* Webhook Callback URL & Verify Token */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2.5">
            <div className="font-black text-slate-800 dark:text-white">
              Step 1 — Paste these into Meta Developers → WhatsApp → Configuration
            </div>
            <div className="flex items-center gap-2 bg-white dark:bg-[#050813] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10">
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold uppercase text-slate-400">Callback URL</div>
                <code className="text-[11px] text-techla-600 dark:text-cyan-400 break-all">{webhookUrl}</code>
              </div>
              <button
                type="button"
                onClick={() => copyText('waUrl', webhookUrl)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-techla-600 hover:text-white font-bold text-[10px] shrink-0"
              >
                {copiedKey === 'waUrl' ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <div className="flex items-center gap-2 bg-white dark:bg-[#050813] px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10">
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold uppercase text-slate-400">Verify Token</div>
                <code className="text-[11px] text-emerald-600 dark:text-emerald-400 break-all">
                  {config.verifyToken}
                </code>
              </div>
              <button
                type="button"
                onClick={() => copyText('waToken', config.verifyToken)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-emerald-600 hover:text-white font-bold text-[10px] shrink-0"
              >
                {copiedKey === 'waToken' ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                Meta Phone Number ID
              </label>
              <input
                type="text"
                value={config.phoneNumberId}
                onChange={(e) => setConfig({ ...config, phoneNumberId: e.target.value })}
                placeholder="e.g. 582910482910384"
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
            </div>
            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                Default Courier Fee (LKR)
              </label>
              <input
                type="number"
                min="0"
                value={config.defaultDeliveryFee}
                onChange={(e) => setConfig({ ...config, defaultDeliveryFee: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
              Meta WhatsApp Permanent Access Token
            </label>
            <input
              type="text"
              value={config.accessToken}
              onChange={(e) => setConfig({ ...config, accessToken: e.target.value })}
              placeholder="EAAQ... (From Meta Business System User Token)"
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
          </div>

          <div>
            <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
              Extra AI Sales Instructions (Optional)
            </label>
            <textarea
              rows={2}
              value={config.customInstructions}
              onChange={(e) => setConfig({ ...config, customInstructions: e.target.value })}
              placeholder="e.g. Always mention 6-month warranty on OMS accessories and free Matale pickup."
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={config.voiceReplyEnabled}
                onChange={(e) => setConfig({ ...config, voiceReplyEnabled: e.target.checked })}
                className="w-4 h-4 accent-emerald-500 rounded"
              />
              <span>Reply with Sinhala Voice Notes (TTS)</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={config.notifyTelegramOnOrder}
                onChange={(e) => setConfig({ ...config, notifyTelegramOnOrder: e.target.checked })}
                className="w-4 h-4 accent-emerald-500 rounded"
              />
              <span>Alert Admins on Telegram on Order</span>
            </label>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save WhatsApp AI Settings'}
            </button>
          </div>
        </form>

        {/* RIGHT: Live WhatsApp AI Simulator (Test right now with real 364 products!) */}
        <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-white/10">
            <div>
              <h3 className="font-heading font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <i className="fa-solid fa-flask text-techla-500" />
                <span>Live AI Sales Simulator (Tests Real 364 Products)</span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Test Sinhala / Singlish / English right now — simulates order confirmation without creating fake DB orders.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setSimMessages([
                  {
                    role: 'ai',
                    text: 'Chat cleared! Type any Sinhala, Singlish, or English customer question to test TECHLA AI.',
                  },
                ])
              }
              className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-rose-500 hover:text-white"
            >
              Reset
            </button>
          </div>

          {/* Quick Test Prompts */}
          <div className="flex flex-wrap gap-1.5">
            {[
              '10000mAh power bank ekak kiyada? Kandy walata delivery puluwanda?',
              'i5 8th gen full set price kiyada?',
              'හෙට කොළඹට 20000mAh power bank එකක් ගෙන්නගන්න පුළුවන්ද?',
            ].map((q, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSimulateSend(q)}
                disabled={simBusy}
                className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 transition-all text-left"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Chat Window */}
          <div className="flex-1 min-h-[260px] max-h-[340px] overflow-y-auto space-y-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-[#040a18] border border-slate-200 dark:border-white/10">
            {simMessages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs whitespace-pre-line leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-emerald-600 text-white rounded-br-sm'
                      : 'bg-white dark:bg-[#0d1930] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-white/10 rounded-bl-sm'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {simBusy && (
              <div className="text-[11px] text-emerald-500 font-bold animate-pulse">
                <i className="fa-solid fa-robot mr-1.5" />
                TECHLA AI is checking live stock &amp; pricing...
              </div>
            )}
          </div>

          {/* Input Bar */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={simInput}
              onChange={(e) => setSimInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSimulateSend();
                }
              }}
              placeholder="Type a customer message in Sinhala, Singlish, or English..."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs"
            />
            <button
              type="button"
              onClick={() => handleSimulateSend()}
              disabled={simBusy || !simInput.trim()}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs disabled:opacity-50 shrink-0"
            >
              <i className="fa-solid fa-paper-plane mr-1" />
              Send
            </button>
          </div>
        </div>
      </div>

      {/* Recent Live WhatsApp AI Conversations */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-heading font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <i className="fa-solid fa-comments text-emerald-500" />
            <span>Recent Live WhatsApp AI Conversations ({sessions.length})</span>
          </h3>
          <button
            type="button"
            onClick={loadAll}
            className="text-xs font-bold text-techla-600 dark:text-cyan-400 hover:underline"
          >
            <i className="fa-solid fa-rotate-right mr-1" /> Refresh
          </button>
        </div>
        {sessions.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            No live WhatsApp AI chats yet. Once Meta WhatsApp Cloud API is connected and Bot is enabled, every customer chat &amp; confirmed order will appear here in real time.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sessions.slice(0, 8).map((s, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-slate-900 dark:text-white">
                    {s.customerName || 'Customer'} ({s.phone})
                  </span>
                  {s.lastOrderId && (
                    <span className="text-[10px] font-black px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-600 dark:text-emerald-300">
                      Order {s.lastOrderId}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-300 line-clamp-2">
                  {s.messages?.[s.messages.length - 1]?.text || ''}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
