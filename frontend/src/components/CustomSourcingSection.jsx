import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../constants/api';
import { isValidSriLankanPhone, cleanPhone } from '../utils/validators';

export default function CustomSourcingSection() {
  const [partName, setPartName] = useState('');
  const [targetBudget, setTargetBudget] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [formError, setFormError] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('94771234567');

  useEffect(() => {
    fetch(`${API_BASE_URL}/settings`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.whatsappNumber) {
          setWhatsappNumber(data.whatsappNumber.replace(/[^0-9]/g, ''));
        }
      })
      .catch(() => {});
  }, []);

  const submitInquiry = (e) => {
    e.preventDefault();
    setFormError('');

    if (partName.trim().length < 2) {
      setFormError('Please enter a valid item or model name (at least 2 characters).');
      return;
    }

    if (contactNumber.trim() && !isValidSriLankanPhone(contactNumber)) {
      setFormError('Please enter a valid Sri Lankan phone/WhatsApp number (e.g. 077 123 4567) or leave it blank.');
      return;
    }

    const msg = `*🔍 CUSTOM PART SOURCING INQUIRY - TECHLA*%0A-------------------------------------%0A` +
      `*Item / Model Required:* ${encodeURIComponent(partName.trim())}%0A` +
      `*Target Budget:* ${encodeURIComponent(targetBudget.trim() || 'Best Market Rate')}%0A` +
      `*Client Contact:* ${encodeURIComponent(contactNumber.trim() ? cleanPhone(contactNumber) : 'Via WhatsApp')}%0A%0A` +
      `Please check current distributor stock, best pricing, and warranty options for this item.`;

    window.open(`https://wa.me/${whatsappNumber}?text=${msg}`, '_blank');
  };

  return (
    <section id="custom-order" className="py-14 bg-gradient-to-r from-blue-900 via-techla-900 to-slate-900 text-white relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          
          <div className="lg:col-span-6 space-y-4">
            <span className="text-xs font-bold font-tech uppercase tracking-widest text-cyan-400 px-3 py-1 rounded-full bg-white/10 border border-white/15">
              Don't See What You Need?
            </span>
            <h2 className="font-heading text-2xl sm:text-4xl font-extrabold leading-tight">
              Looking for a Specific Computer Part or CCTV System?
            </h2>

            <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-300">
              <span className="flex items-center gap-1.5">
                <i className="fa-solid fa-check text-cyan-400" /> No Old Stock Markups
              </span>
              <span className="flex items-center gap-1.5">
                <i className="fa-solid fa-check text-cyan-400" /> Fresh Agent Barcode Warranty
              </span>
              <span className="flex items-center gap-1.5">
                <i className="fa-solid fa-check text-cyan-400" /> Island-wide Express Delivery
              </span>
            </div>
          </div>

          {/* Quick Request Form */}
          <div className="lg:col-span-6">
            <form
              onSubmit={submitInquiry}
              className="rounded-3xl bg-white/10 backdrop-blur-xl border border-white/20 p-6 sm:p-8 space-y-4 shadow-2xl"
            >
              <h3 className="font-heading font-bold text-base text-white flex items-center gap-2">
                <i className="fa-solid fa-paper-plane text-cyan-400 text-sm" /> Request Price & Availability
              </h3>

              {formError && (
                <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold flex items-center gap-2">
                  <i className="fa-solid fa-triangle-exclamation" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="text-[11px] text-slate-300 block mb-1">
                  Part Name / Model *
                </label>
                <input
                  type="text"
                  required
                  value={partName}
                  onChange={(e) => setPartName(e.target.value)}
                  placeholder="e.g. RTX 4060 Ti 16GB, or 4-Cam Hikvision ColorVu Setup..."
                  className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/20 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-300 block mb-1">
                    Target Budget (Optional)
                  </label>
                  <input
                    type="text"
                    value={targetBudget}
                    onChange={(e) => setTargetBudget(e.target.value)}
                    placeholder="e.g. LKR 150,000"
                    className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/20 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-300 block mb-1">
                    Your Phone / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    placeholder="07X XXX XXXX"
                    className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/20 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-techla-500 hover:from-cyan-300 hover:to-techla-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95"
              >
                <i className="fa-brands fa-whatsapp text-sm" />
                <span>Check Live Stock & Best Price</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
