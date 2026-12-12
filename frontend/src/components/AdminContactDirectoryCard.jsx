import React, { useState, useEffect, useCallback } from 'react';
import { API_BASE_URL } from '../constants/api';
import { invalidateClientCache } from '../utils/storeCache';

const ACCENT_STYLES = {
  blue: 'border-techla-500/25 bg-techla-500/5',
  indigo: 'border-indigo-500/25 bg-indigo-500/5',
  emerald: 'border-emerald-500/25 bg-emerald-500/5',
  amber: 'border-amber-500/25 bg-amber-500/5',
  rose: 'border-rose-500/25 bg-rose-500/5',
};

const ICON_COLORS = {
  blue: 'text-techla-600 dark:text-cyan-400',
  indigo: 'text-indigo-600 dark:text-indigo-400',
  emerald: 'text-emerald-600 dark:text-emerald-400',
  amber: 'text-amber-600 dark:text-amber-400',
  rose: 'text-rose-600 dark:text-rose-400',
};

export default function AdminContactDirectoryCard({ token }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [sections, setSections] = useState([]);
  const [showroomAddress, setShowroomAddress] = useState('No. 13/6, Nugapitiya, Matale');
  const [businessHours, setBusinessHours] = useState('Mon – Sat: 9:00 AM – 7:00 PM');

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/settings/contact-directory`);
      if (res.ok) {
        const data = await res.json();
        setSections(Array.isArray(data.sections) ? data.sections : []);
        setShowroomAddress(data.showroomAddress || 'No. 13/6, Nugapitiya, Matale');
        setBusinessHours(data.businessHours || 'Mon – Sat: 9:00 AM – 7:00 PM');
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Failed to load Contact Us directory.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const updateSectionField = (secIdx, field, value) => {
    setSections((prev) =>
      prev.map((sec, idx) => (idx === secIdx ? { ...sec, [field]: value } : sec))
    );
  };

  const addItem = (secIdx, listKey) => {
    setSections((prev) =>
      prev.map((sec, idx) =>
        idx === secIdx ? { ...sec, [listKey]: [...(sec[listKey] || []), ''] } : sec
      )
    );
  };

  const updateItem = (secIdx, listKey, itemIdx, val) => {
    setSections((prev) =>
      prev.map((sec, idx) => {
        if (idx !== secIdx) return sec;
        const nextList = [...(sec[listKey] || [])];
        nextList[itemIdx] = val;
        return { ...sec, [listKey]: nextList };
      })
    );
  };

  const removeItem = (secIdx, listKey, itemIdx) => {
    setSections((prev) =>
      prev.map((sec, idx) => {
        if (idx !== secIdx) return sec;
        return { ...sec, [listKey]: (sec[listKey] || []).filter((_, i) => i !== itemIdx) };
      })
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await fetch(`${API_BASE_URL}/settings/contact-directory`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          sections,
          showroomAddress,
          businessHours,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSections(Array.isArray(data.sections) ? data.sections : sections);
        setShowroomAddress(data.showroomAddress || showroomAddress);
        setBusinessHours(data.businessHours || businessHours);
        invalidateClientCache('settings');
        setStatusMsg({
          type: 'success',
          text: '✅ Contact Us Directory saved! All numbers & emails on techla.lk/contact are now live.',
        });
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Failed to save Contact Us directory.' });
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Network error saving Contact Us directory.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="lg:col-span-2 p-6 rounded-3xl bg-white dark:bg-[#071126] border border-techla-500/30 shadow-sm space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/10">
        <div>
          <h3 className="font-heading font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
            <i className="fa-solid fa-address-book text-techla-500" />
            <span>Contact Us Page Setup (Department Phones &amp; Emails)</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Manually add as many phone numbers &amp; emails as you want for each department (Sales, IT Solutions, WhatsApp, Payments, Warranty) shown on <strong>techla.lk/contact</strong>.
          </p>
        </div>
        <a
          href="/contact"
          target="_blank"
          rel="noopener noreferrer"
          className="px-3.5 py-2 rounded-xl bg-techla-500/10 hover:bg-techla-500/20 text-techla-600 dark:text-cyan-400 font-extrabold text-xs flex items-center gap-1.5 self-start sm:self-auto shrink-0"
        >
          <i className="fa-solid fa-arrow-up-right-from-square text-[10px]" />
          <span>Preview /contact</span>
        </a>
      </div>

      {statusMsg.text && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold border ${
            statusMsg.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {loading ? (
        <div className="py-8 text-center text-xs text-slate-400">Loading Contact Us Directory...</div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sections.map((sec, secIdx) => (
              <div
                key={sec.id || secIdx}
                className={`p-4 rounded-2xl border space-y-3 text-xs ${
                  ACCENT_STYLES[sec.accent] || ACCENT_STYLES.blue
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <i className={`${sec.icon || 'fa-solid fa-phone'} text-sm ${ICON_COLORS[sec.accent] || ICON_COLORS.blue}`} />
                    <div>
                      <h4 className="font-heading font-extrabold text-sm text-slate-900 dark:text-white">
                        {sec.title}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{sec.subtitle}</p>
                    </div>
                  </div>
                </div>

                {/* Phone Numbers List */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-wider text-[10px] text-slate-500 dark:text-slate-400">
                      {sec.isWhatsApp ? 'WhatsApp Numbers' : 'Phone Numbers'}
                    </span>
                    <button
                      type="button"
                      onClick={() => addItem(secIdx, 'phones')}
                      className="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 text-techla-600 dark:text-cyan-400 font-extrabold text-[10px] border border-slate-200 dark:border-white/10"
                    >
                      + Add Number
                    </button>
                  </div>

                  {(sec.phones || []).length === 0 ? (
                    <p className="text-[11px] italic text-slate-400">No numbers added — click + Add Number</p>
                  ) : (
                    (sec.phones || []).map((num, itemIdx) => (
                      <div key={itemIdx} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={num}
                          onChange={(e) => updateItem(secIdx, 'phones', itemIdx, e.target.value)}
                          placeholder="+94 75 640 4100"
                          className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 font-semibold text-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => removeItem(secIdx, 'phones', itemIdx)}
                          title="Remove number"
                          className="w-8 h-8 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 flex items-center justify-center shrink-0"
                        >
                          <i className="fa-solid fa-trash-can text-[11px]" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Email Addresses List (skip for WhatsApp-only card unless user adds one) */}
                {!sec.isWhatsApp && (
                  <div className="space-y-1.5 pt-1 border-t border-slate-200/70 dark:border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="font-bold uppercase tracking-wider text-[10px] text-slate-500 dark:text-slate-400">
                        Email Addresses (Optional)
                      </span>
                      <button
                        type="button"
                        onClick={() => addItem(secIdx, 'emails')}
                        className="px-2.5 py-1 rounded-lg bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 text-indigo-600 dark:text-indigo-400 font-extrabold text-[10px] border border-slate-200 dark:border-white/10"
                      >
                        + Add Email
                      </button>
                    </div>

                    {(sec.emails || []).length === 0 ? (
                      <p className="text-[11px] italic text-slate-400">Optional — click + Add Email if needed</p>
                    ) : (
                      (sec.emails || []).map((em, itemIdx) => (
                        <div key={itemIdx} className="flex items-center gap-1.5">
                          <input
                            type="email"
                            value={em}
                            onChange={(e) => updateItem(secIdx, 'emails', itemIdx, e.target.value)}
                            placeholder="support@techla.lk"
                            className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 font-semibold text-slate-900 dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={() => removeItem(secIdx, 'emails', itemIdx)}
                            title="Remove email"
                            className="w-8 h-8 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 flex items-center justify-center shrink-0"
                          >
                            <i className="fa-solid fa-trash-can text-[11px]" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Showroom Address & Hours */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2">
            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                Showroom Address (Displayed on /contact)
              </label>
              <input
                type="text"
                value={showroomAddress}
                onChange={(e) => setShowroomAddress(e.target.value)}
                placeholder="No. 13/6, Nugapitiya, Matale"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-semibold text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                Business Hours
              </label>
              <input
                type="text"
                value={businessHours}
                onChange={(e) => setBusinessHours(e.target.value)}
                placeholder="Mon – Sat: 9:00 AM – 7:00 PM"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-semibold text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto px-7 py-3 rounded-xl bg-gradient-to-r from-techla-600 to-blue-600 hover:from-techla-500 hover:to-blue-500 text-white font-extrabold text-xs shadow-md transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <i className={`fa-solid ${saving ? 'fa-spinner fa-spin' : 'fa-floppy-disk'}`} />
            <span>{saving ? 'Saving Contact Us Directory...' : 'Save Contact Us Directory'}</span>
          </button>
        </>
      )}
    </form>
  );
}
