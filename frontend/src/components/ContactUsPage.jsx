import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import ContactForm from './ContactForm';
import { API_BASE_URL } from '../constants/api';
import { toTelHref } from '../utils/phoneHelpers';

const CARD_THEME = {
  blue: {
    border: 'border-techla-500/25',
    iconBg: 'bg-techla-500/15 text-techla-600 dark:text-cyanGlow',
    badge: 'text-techla-600 dark:text-cyan-400',
    pillHover: 'hover:bg-techla-500/10 hover:border-techla-500/40',
    actionText: 'text-techla-600 dark:text-cyan-400',
  },
  indigo: {
    border: 'border-indigo-500/25',
    iconBg: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
    badge: 'text-indigo-600 dark:text-indigo-400',
    pillHover: 'hover:bg-indigo-500/10 hover:border-indigo-500/40',
    actionText: 'text-indigo-600 dark:text-indigo-400',
  },
  emerald: {
    border: 'border-emerald-500/25',
    iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    badge: 'text-emerald-600 dark:text-emerald-400',
    pillHover: 'hover:bg-emerald-500/15 hover:border-emerald-500/40',
    actionText: 'text-emerald-600 dark:text-emerald-400',
  },
  amber: {
    border: 'border-amber-500/25',
    iconBg: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    badge: 'text-amber-600 dark:text-amber-400',
    pillHover: 'hover:bg-amber-500/15 hover:border-amber-500/40',
    actionText: 'text-amber-600 dark:text-amber-400',
  },
  rose: {
    border: 'border-rose-500/25',
    iconBg: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
    badge: 'text-rose-600 dark:text-rose-400',
    pillHover: 'hover:bg-rose-500/10 hover:border-rose-500/40',
    actionText: 'text-rose-600 dark:text-rose-400',
  },
};

const FALLBACK_DIRECTORY = {
  sections: [
    {
      id: 'sales',
      title: 'Sales & Store Inquiries',
      subtitle: 'Product availability, laptops, PC builds & general store assistance',
      icon: 'fa-solid fa-phone-volume',
      accent: 'blue',
      isWhatsApp: false,
      phones: ['+94 75 640 4100', '+94 76 842 7412'],
      emails: ['support@techla.lk'],
    },
    {
      id: 'it-solutions',
      title: 'IT Solutions & Digital Services',
      subtitle: 'Websites, POS software, mobile apps, CCTV, networking & digital marketing',
      icon: 'fa-solid fa-laptop-code',
      accent: 'indigo',
      isWhatsApp: false,
      phones: ['+94 75 640 4100'],
      emails: ['support@techla.lk'],
    },
    {
      id: 'whatsapp',
      title: 'Official WhatsApp Support',
      subtitle: 'Fastest replies, product photos, quotations & bank slip submissions',
      icon: 'fa-brands fa-whatsapp',
      accent: 'emerald',
      isWhatsApp: true,
      phones: ['+94 75 640 4100'],
      emails: [],
    },
    {
      id: 'payments',
      title: 'Payment & Order Support',
      subtitle: 'Bank transfers, Koko 3x installments, HelaPay / LankaQR & COD confirmations',
      icon: 'fa-solid fa-credit-card',
      accent: 'amber',
      isWhatsApp: false,
      phones: ['+94 75 640 4100'],
      emails: [],
    },
    {
      id: 'warranty',
      title: 'Warranty & Technical Support',
      subtitle: 'Authorized barcode warranty claims, repairs & technical troubleshooting',
      icon: 'fa-solid fa-screwdriver-wrench',
      accent: 'rose',
      isWhatsApp: false,
      phones: ['+94 75 640 4100'],
      emails: ['support@techla.lk'],
    },
  ],
  showroomAddress: 'No. 13/6, Nugapitiya, Matale',
  businessHours: 'Mon – Sat: 9:00 AM – 7:00 PM',
};

export default function ContactUsPage() {
  const [directory, setDirectory] = useState(FALLBACK_DIRECTORY);

  useEffect(() => {
    fetch(`${API_BASE_URL}/settings/contact-directory`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.sections) && data.sections.length > 0) {
          setDirectory(data);
        }
      })
      .catch(() => {});
  }, []);

  const visibleSections = (directory.sections || []).filter(
    (s) => (s.phones && s.phones.length > 0) || (s.emails && s.emails.length > 0)
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#050813] transition-colors">
      {/* Top Hero Banner */}
      <section className="relative pt-10 pb-12 sm:pt-14 sm:pb-16 border-b border-slate-200 dark:border-white/5 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 text-[11px] font-extrabold font-tech uppercase tracking-widest text-techla-600 dark:text-cyanGlow px-3.5 py-1.5 rounded-full bg-techla-500/10 border border-techla-500/20">
              <i className="fa-solid fa-headset" />
              <span>Customer Support &amp; Direct Contacts</span>
            </span>
            <h1 className="mt-4 font-heading text-3xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
              Contact{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-techla-600 to-cyan-500 dark:from-techla-400 dark:to-cyanGlow">
                TECHLA (PVT) LTD
              </span>
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Reach the exact team you need — Sales, IT Solutions, WhatsApp Support, Payment Verification, or Warranty &amp; Technical Assistance.
            </p>
          </div>

          {/* Dynamic Department Contact Cards (Managed directly from Admin Dashboard) */}
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleSections.map((sec) => {
              const theme = CARD_THEME[sec.accent] || CARD_THEME.blue;
              return (
                <div
                  key={sec.id}
                  className={`p-6 rounded-3xl bg-white dark:bg-[#0b1429] border ${theme.border} shadow-sm flex flex-col justify-between gap-4`}
                >
                  <div>
                    <div className="flex items-center gap-3 mb-3">
                      <div className={`w-11 h-11 rounded-2xl ${theme.iconBg} flex items-center justify-center text-lg shrink-0`}>
                        <i className={sec.icon || 'fa-solid fa-phone'} />
                      </div>
                      <div>
                        <h2 className="font-heading font-extrabold text-base text-slate-900 dark:text-white leading-snug">
                          {sec.title}
                        </h2>
                      </div>
                    </div>

                    {sec.subtitle && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
                        {sec.subtitle}
                      </p>
                    )}

                    {/* Phone / WhatsApp Numbers */}
                    {sec.phones && sec.phones.length > 0 && (
                      <div className="space-y-2 mb-3">
                        {sec.phones.map((num, idx) => {
                          const waDigits = String(num).replace(/[^0-9]/g, '');
                          const normalizedWa = waDigits.startsWith('0') ? `94${waDigits.slice(1)}` : waDigits;
                          return sec.isWhatsApp ? (
                            <a
                              key={idx}
                              href={`https://wa.me/${normalizedWa}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 font-bold text-sm transition-all group"
                            >
                              <span className="flex items-center gap-2">
                                <i className="fa-brands fa-whatsapp text-base text-emerald-600 dark:text-emerald-400" />
                                <span>{num}</span>
                              </span>
                              <span className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300 group-hover:translate-x-0.5 transition-transform">
                                Chat Now →
                              </span>
                            </a>
                          ) : (
                            <a
                              key={idx}
                              href={toTelHref(num)}
                              className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 ${theme.pillHover} text-slate-900 dark:text-white font-bold text-sm transition-all group`}
                            >
                              <span className="flex items-center gap-2">
                                <i className={`fa-solid fa-phone text-xs ${theme.actionText}`} />
                                <span>{num}</span>
                              </span>
                              <span className={`text-[11px] font-extrabold ${theme.actionText} group-hover:translate-x-0.5 transition-transform`}>
                                Call Now →
                              </span>
                            </a>
                          );
                        })}
                      </div>
                    )}

                    {/* Emails */}
                    {sec.emails && sec.emails.length > 0 && (
                      <div className="space-y-2">
                        {sec.emails.map((email, idx) => (
                          <a
                            key={idx}
                            href={`mailto:${email}`}
                            className={`flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 ${theme.pillHover} text-slate-800 dark:text-slate-200 font-semibold text-xs transition-all group`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <i className={`fa-solid fa-envelope text-xs shrink-0 ${theme.actionText}`} />
                              <span className="truncate">{email}</span>
                            </span>
                            <span className={`text-[11px] font-extrabold shrink-0 ${theme.actionText}`}>
                              Email →
                            </span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Showroom & Pickup Location Card */}
            <div className="p-6 rounded-3xl bg-white dark:bg-[#0b1429] border border-slate-200 dark:border-white/10 shadow-sm flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-white/10 text-techla-600 dark:text-cyanGlow flex items-center justify-center text-lg shrink-0">
                    <i className="fa-solid fa-location-dot" />
                  </div>
                  <div>
                    <h2 className="font-heading font-extrabold text-base text-slate-900 dark:text-white">
                      Showroom &amp; Hours
                    </h2>
                  </div>
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-white mb-1.5">
                  {directory.showroomAddress || 'No. 13/6, Nugapitiya, Matale'}
                </p>
                {directory.businessHours && (
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-3 flex items-center gap-1.5">
                    <i className="fa-regular fa-clock" />
                    <span>{directory.businessHours}</span>
                  </p>
                )}
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Visit our showroom for pickup, direct barcode warranty claims &amp; IT consultations.
                </p>
              </div>
              <div className="space-y-2 pt-2">
                <Link
                  to="/track-order"
                  className="w-full py-2 px-3.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-extrabold text-xs flex items-center justify-between transition-all"
                >
                  <span className="flex items-center gap-2">
                    <i className="fa-solid fa-truck-fast" />
                    <span>Track Your Order</span>
                  </span>
                  <i className="fa-solid fa-arrow-right text-[10px]" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Direct Inquiry & Quotation Form */}
      <ContactForm />
    </div>
  );
}
