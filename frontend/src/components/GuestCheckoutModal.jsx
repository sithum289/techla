import React, { useState, useEffect } from 'react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../constants/api';

export default function GuestCheckoutModal({ isOpen, onClose, directItem }) {
  const { cartItems, totalAmount, clearCart, setIsCartOpen } = useCart();
  const { user, token } = useAuth();

  // If buying a direct item (Buy Now), use that item. Otherwise use cartItems.
  const isDirect = Boolean(directItem);
  const checkoutItems = isDirect
    ? [
        {
          id: directItem.id,
          title: directItem.title,
          price: directItem.price,
          quantity: directItem.quantity || directItem.qty || 1,
        },
      ]
    : cartItems;

  const checkoutTotal = isDirect
    ? directItem.price * (directItem.quantity || directItem.qty || 1)
    : totalAmount;

  // Checkout Steps: 1 = Delivery Details, 2 = Payment Method & Bank QR
  const [step, setStep] = useState(1);

  // Form State
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [shippingAddress, setShippingAddress] = useState('');
  const [notes, setNotes] = useState('');

  // Payment State
  const [paymentMethod, setPaymentMethod] = useState('cod'); // 'cod' | 'bank' | 'koko' | 'helapay'
  const [paymentReceipt, setPaymentReceipt] = useState('');

  // Store Settings (Dynamic Bank details, QR, WhatsApp)
  const [settings, setSettings] = useState({
    bankName: 'Commercial Bank of Ceylon',
    accountName: 'TECHLA (PVT) LTD',
    accountNumber: '100012345678',
    branchName: 'Kollupitiya Branch',
    bankQrCodeUrl: '',
    whatsappNumber: '94771234567',
    kokoEnabled: true,
    kokoInstructions: 'Pay in 3 interest-free installments with Koko. Send transaction confirmation to WhatsApp.',
    helaPayEnabled: true,
    helaPayInstructions: 'Scan HelaPay / LankaQR with any Sri Lankan banking app (Commercial, Sampath, BOC, FriMi) to pay instantly.',
  });

  const [loading, setLoading] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(null);
  const [error, setError] = useState('');
  const [copiedBank, setCopiedBank] = useState(false);

  useEffect(() => {
    if (user) {
      if (user.name) setCustomerName(user.name);
      if (user.phone) setCustomerPhone(user.phone);
      if (user.email) setCustomerEmail(user.email);
    }
  }, [user]);

  // Fetch live store payment settings
  useEffect(() => {
    if (isOpen) {
      fetch(`${API_BASE_URL}/settings`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data) setSettings((prev) => ({ ...prev, ...data }));
        })
        .catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleNextToPayment = (e) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim() || !shippingAddress.trim()) {
      setError('Please fill in Your Name, Phone Number, and Delivery Address.');
      return;
    }
    setError('');
    setStep(2);
  };

  const handleBackToDetails = () => {
    setError('');
    setStep(1);
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const payload = {
        customerName,
        customerPhone,
        customerEmail,
        shippingAddress,
        notes,
        paymentMethod,
        paymentReceipt,
        totalAmount: checkoutTotal,
        items: checkoutItems.map((item) => ({
          productId: item.id || null,
          title: item.title,
          price: item.price,
          quantity: item.quantity || item.qty || 1,
        })),
      };

      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${API_BASE_URL}/orders`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to place order');

      setOrderSuccess(data.order);
      if (!isDirect) {
        clearCart();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyAccount = () => {
    const details = `Bank: ${settings.bankName}\nAccount Name: ${settings.accountName}\nAccount No: ${settings.accountNumber}\nBranch: ${settings.branchName}`;
    navigator.clipboard?.writeText(details);
    setCopiedBank(true);
    setTimeout(() => setCopiedBank(false), 2000);
  };

  const handleDone = () => {
    setOrderSuccess(null);
    setStep(1);
    onClose();
    setIsCartOpen(false);
  };

  // Helper dynamic QR Code URL (Generates standard LankaQR / Payment QR if custom upload is empty)
  const displayQrCode = settings.bankQrCodeUrl || 
    `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(
      `TECHLA PVT LTD | Bank: ${settings.bankName} | Acc: ${settings.accountNumber} | Total: LKR ${checkoutTotal}`
    )}`;

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />

      {/* Viewport-pinned Close Button (Never clipped on mobile or desktop) */}
      <button
        onClick={onClose}
        aria-label="Close Checkout"
        className="fixed top-3 right-3 sm:top-5 sm:right-6 z-[550] px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-extrabold text-xs sm:text-sm tracking-wide shadow-2xl ring-4 ring-black/50 border border-white/30 flex items-center gap-1.5 cursor-pointer transition-all"
      >
        <i className="fa-solid fa-xmark text-sm sm:text-base" />
        <span>CLOSE (✕)</span>
      </button>

      <div className="relative w-full max-w-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 rounded-2xl sm:rounded-3xl p-5 sm:p-7 shadow-2xl z-10 animate-in fade-in zoom-in-95 max-h-[92vh] overflow-y-auto my-auto">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 sm:right-5 sm:top-5 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-rose-500 hover:text-white text-slate-500 dark:text-slate-300 text-xs font-bold flex items-center gap-1 transition-all"
        >
          <i className="fa-solid fa-xmark text-sm" />
          <span className="hidden sm:inline">Close</span>
        </button>

        {orderSuccess ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center text-3xl">
              <i className="fa-solid fa-check" />
            </div>
            <h3 className="text-2xl font-black text-slate-900 dark:text-white font-heading">
              Order Placed Successfully!
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Thank you, <span className="font-bold text-slate-800 dark:text-slate-200">{orderSuccess.customerName}</span>. Your order reference is:
            </p>
            <div className="p-3 rounded-xl bg-slate-100 dark:bg-white/5 font-mono text-sm font-bold text-techla-600 dark:text-cyan-400">
              #{orderSuccess.id.slice(0, 8).toUpperCase()}
            </div>

            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-slate-700 dark:text-slate-300 text-left space-y-1">
              <div className="font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <i className="fa-solid fa-credit-card" />
                <span>Payment Method: {orderSuccess.paymentMethod?.toUpperCase()}</span>
              </div>
              {orderSuccess.paymentMethod !== 'cod' ? (
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Please send your payment slip / transaction screenshot with Order #{orderSuccess.id.slice(0, 8).toUpperCase()} to our official WhatsApp{' '}
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">+{settings.whatsappNumber}</span> for priority dispatch.
                </p>
              ) : (
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Pay cash upon courier delivery. Our agent will call or WhatsApp you at <span className="font-bold">{orderSuccess.customerPhone}</span> to confirm shipment.
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <a
                href={`https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(
                  `Hi TECHLA, I placed Order #${orderSuccess.id.slice(0, 8).toUpperCase()} for LKR ${Number(checkoutTotal).toLocaleString()} (${orderSuccess.paymentMethod?.toUpperCase()}). Kindly confirm dispatch.`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all"
              >
                <i className="fa-brands fa-whatsapp text-sm" />
                <span>WhatsApp Slip / Receipt</span>
              </a>
              <button
                onClick={handleDone}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-800 dark:text-white font-bold text-xs transition-all"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        ) : (
          <div>
            {/* Steps Progress Indicator */}
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200 dark:border-white/10">
              <div className="flex items-center gap-2">
                <span
                  className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center transition-all ${
                    step === 1
                      ? 'bg-techla-600 text-white shadow-md'
                      : 'bg-emerald-500 text-white'
                  }`}
                >
                  {step > 1 ? <i className="fa-solid fa-check text-[10px]" /> : '1'}
                </span>
                <span className={`text-xs font-extrabold ${step === 1 ? 'text-techla-600 dark:text-cyan-400' : 'text-slate-400'}`}>
                  Delivery
                </span>
                <i className="fa-solid fa-chevron-right text-[10px] text-slate-300" />
                <span
                  className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center transition-all ${
                    step === 2
                      ? 'bg-techla-600 text-white shadow-md'
                      : 'bg-slate-100 dark:bg-white/10 text-slate-400'
                  }`}
                >
                  2
                </span>
                <span className={`text-xs font-extrabold ${step === 2 ? 'text-techla-600 dark:text-cyan-400' : 'text-slate-400'}`}>
                  Payment & Bank
                </span>
              </div>

              <span className="text-[10px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded bg-techla-50 dark:bg-techla-500/20 text-techla-600 dark:text-cyan-300">
                {isDirect ? '⚡ Direct Buy' : 'Checkout'}
              </span>
            </div>

            {/* Order Items Summary Strip */}
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 mb-4 text-xs flex items-center justify-between">
              <div className="truncate pr-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400 text-[11px] block">Items ({checkoutItems.length}):</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 truncate block">
                  {checkoutItems.map((i) => `${i.quantity || 1}x ${i.title}`).join(', ')}
                </span>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[10px] text-slate-400 block uppercase font-tech">Total Payable</span>
                <span className="font-tech text-techla-600 dark:text-cyan-400 font-extrabold text-sm sm:text-base">
                  LKR {Number(checkoutTotal).toLocaleString()}
                </span>
              </div>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-semibold flex items-center gap-2">
                <i className="fa-solid fa-circle-exclamation shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* ===================== STEP 1: DELIVERY DETAILS ===================== */}
            {step === 1 && (
              <form onSubmit={handleNextToPayment} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                      Your Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Ruwan Silva"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-techla-500 transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                      Phone / WhatsApp *
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0771234567"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-techla-500 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="ruwan@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-techla-500 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                    Delivery Address *
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="House No, Street, City / Area, Postal Code"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-techla-500 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                    Special Notes / Delivery Remarks
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Call before delivery, leave with security, etc."
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-techla-500 transition-all"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-techla-600 to-blue-600 hover:from-techla-500 hover:to-blue-500 text-white font-bold text-xs sm:text-sm shadow-xl shadow-techla-500/20 transition-all transform active:scale-95 flex items-center justify-center gap-2"
                >
                  <span>Continue to Payment Method</span>
                  <i className="fa-solid fa-arrow-right" />
                </button>
              </form>
            )}

            {/* ===================== STEP 2: PAYMENT METHOD & BANK / QR DETAILS ===================== */}
            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white mb-2 flex items-center gap-2">
                    <i className="fa-solid fa-wallet text-techla-500" />
                    <span>Select Payment Option:</span>
                  </h4>

                  {/* Payment Options Grid */}
                  <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                    {/* Option 1: Cash On Delivery */}
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cod')}
                      className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                        paymentMethod === 'cod'
                          ? 'border-techla-600 dark:border-cyan-400 bg-techla-50/50 dark:bg-cyan-950/20 ring-2 ring-techla-500/20'
                          : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <i className="fa-solid fa-truck-fast text-emerald-500 text-base" />
                        <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                          paymentMethod === 'cod' ? 'border-techla-600 bg-techla-600' : 'border-slate-300'
                        }`}>
                          {paymentMethod === 'cod' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </span>
                      </div>
                      <span className="font-bold text-xs text-slate-900 dark:text-white block">
                        Cash on Delivery
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        Pay upon courier arrival
                      </span>
                    </button>

                    {/* Option 2: Bank Transfer & LankaQR */}
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('bank')}
                      className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                        paymentMethod === 'bank'
                          ? 'border-techla-600 dark:border-cyan-400 bg-techla-50/50 dark:bg-cyan-950/20 ring-2 ring-techla-500/20'
                          : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <i className="fa-solid fa-building-columns text-techla-500 text-base" />
                        <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                          paymentMethod === 'bank' ? 'border-techla-600 bg-techla-600' : 'border-slate-300'
                        }`}>
                          {paymentMethod === 'bank' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </span>
                      </div>
                      <span className="font-bold text-xs text-slate-900 dark:text-white block">
                        Bank Transfer / QR
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        Direct Deposit / LankaQR
                      </span>
                    </button>

                    {/* Option 3: Koko Pay (Buy Now Pay Later) */}
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('koko')}
                      className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                        paymentMethod === 'koko'
                          ? 'border-techla-600 dark:border-cyan-400 bg-techla-50/50 dark:bg-cyan-950/20 ring-2 ring-techla-500/20'
                          : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-black uppercase bg-violet-600 text-white tracking-wider">
                          KOKO
                        </span>
                        <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                          paymentMethod === 'koko' ? 'border-techla-600 bg-techla-600' : 'border-slate-300'
                        }`}>
                          {paymentMethod === 'koko' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </span>
                      </div>
                      <span className="font-bold text-xs text-slate-900 dark:text-white block">
                        Koko Pay (3x)
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        3 Interest-Free Installments
                      </span>
                    </button>

                    {/* Option 4: HelaPay / LankaQR */}
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('helapay')}
                      className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                        paymentMethod === 'helapay'
                          ? 'border-techla-600 dark:border-cyan-400 bg-techla-50/50 dark:bg-cyan-950/20 ring-2 ring-techla-500/20'
                          : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-black uppercase bg-amber-500 text-slate-950 tracking-wider">
                          HELA PAY
                        </span>
                        <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                          paymentMethod === 'helapay' ? 'border-techla-600 bg-techla-600' : 'border-slate-300'
                        }`}>
                          {paymentMethod === 'helapay' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </span>
                      </div>
                      <span className="font-bold text-xs text-slate-900 dark:text-white block">
                        HelaPay / LankaQR
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        Any SL Banking App
                      </span>
                    </button>
                  </div>
                </div>

                {/* ===================== PAYMENT DETAILS CARD ===================== */}
                {paymentMethod === 'cod' && (
                  <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 text-xs space-y-2">
                    <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300">
                      <i className="fa-solid fa-box-open" />
                      <span>Cash on Delivery Verification</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 text-[11px] leading-relaxed">
                      Your order will be packed and dispatched to <span className="font-bold">{shippingAddress}</span>. You can inspect the package condition and pay the exact amount to the courier.
                    </p>
                  </div>
                )}

                {(paymentMethod === 'bank' || paymentMethod === 'helapay') && (
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-white/10">
                      <div className="flex items-center gap-2 font-black text-slate-900 dark:text-white">
                        <i className="fa-solid fa-qrcode text-techla-500 text-sm" />
                        <span>{paymentMethod === 'helapay' ? 'HelaPay / LankaQR Payment' : 'Official Bank Account & QR'}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyAccount}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-[10px] font-bold text-techla-600 dark:text-cyan-400 hover:bg-slate-50 transition-all flex items-center gap-1"
                      >
                        <i className="fa-solid fa-copy" />
                        <span>{copiedBank ? 'Copied!' : 'Copy Bank Details'}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      {/* Bank Details Text */}
                      <div className="sm:col-span-7 space-y-1.5 text-[11px]">
                        <div>
                          <span className="text-slate-400 text-[10px] block">BANK NAME:</span>
                          <span className="font-extrabold text-slate-900 dark:text-white">{settings.bankName}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 text-[10px] block">ACCOUNT NAME:</span>
                          <span className="font-extrabold text-slate-900 dark:text-white">{settings.accountName}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 text-[10px] block">ACCOUNT NUMBER:</span>
                          <span className="font-tech font-black text-sm text-techla-600 dark:text-cyan-400 tracking-wider">
                            {settings.accountNumber}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 text-[10px] block">BRANCH:</span>
                          <span className="font-semibold text-slate-700 dark:text-slate-300">{settings.branchName}</span>
                        </div>
                      </div>

                      {/* LankaQR / Payment QR Code */}
                      <div className="sm:col-span-5 flex flex-col items-center justify-center p-2.5 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10">
                        <img
                          src={displayQrCode}
                          alt="Techla Payment QR Code"
                          className="w-24 h-24 object-contain rounded-lg"
                        />
                        <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-300 mt-1">
                          Scan to Pay
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Bank Transaction Ref / Slip Note (Optional)
                      </label>
                      <input
                        type="text"
                        value={paymentReceipt}
                        onChange={(e) => setPaymentReceipt(e.target.value)}
                        placeholder="e.g. Ref # 992837 or Depositor Name"
                        className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-xs"
                      />
                    </div>
                  </div>
                )}

                {paymentMethod === 'koko' && (
                  <div className="p-4 rounded-2xl bg-violet-50 dark:bg-violet-950/20 border border-violet-200 dark:border-violet-800/40 text-xs space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-violet-900 dark:text-violet-300 text-xs flex items-center gap-1.5">
                        <i className="fa-solid fa-credit-card" />
                        <span>Koko Buy Now Pay Later (3x Installments)</span>
                      </span>
                      <span className="font-tech font-black text-xs text-violet-700 dark:text-violet-300">
                        3 x LKR {Math.round(checkoutTotal / 3).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {settings.kokoInstructions || 'Pay the first installment now, and the remaining 2 installments over the next 60 days with 0% interest.'}
                    </p>
                    <div className="p-2.5 rounded-xl bg-white/70 dark:bg-white/5 border border-violet-200 dark:border-violet-800/30 text-[10px] text-slate-600 dark:text-slate-400">
                      💡 After submitting order, we will send you the instant Koko payment link directly on your WhatsApp ({customerPhone}).
                    </div>
                  </div>
                )}

                {/* Actions: Back & Confirm Order */}
                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleBackToDetails}
                    className="px-4 py-3 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-all"
                  >
                    <i className="fa-solid fa-arrow-left" />
                    <span>Back</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={loading}
                    className="flex-1 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs sm:text-sm shadow-xl shadow-emerald-500/25 transition-all transform active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <i className="fa-solid fa-circle-check text-base" />
                    <span>
                      {loading
                        ? 'Placing Order...'
                        : paymentMethod === 'cod'
                        ? 'Place Order (Cash on Delivery)'
                        : `Confirm Order (${paymentMethod.toUpperCase()})`}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
