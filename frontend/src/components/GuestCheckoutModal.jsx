import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../constants/api';
import {
  isValidName,
  isValidSriLankanPhone,
  isValidEmail,
  isValidAddress,
  cleanPhone,
} from '../utils/validators';
import { saveRecentOrder } from '../utils/recentOrders';
import { parsePhoneNumbers, toTelHref } from '../utils/phoneHelpers';
import { getBankBrandMeta } from '../utils/bankBrandHelper';

export default function GuestCheckoutModal({ isOpen, onClose, directItem, onNavigateAway = null }) {
  const navigate = useNavigate();
  const { cartItems, totalAmount, clearCart, setIsCartOpen } = useCart();
  const { user, token } = useAuth();

  // If buying a direct item (Buy Now), allow adjusting quantity cleanly inside checkout too
  const isDirect = Boolean(directItem);
  const [directQty, setDirectQty] = useState(
    Number(directItem?.quantity || directItem?.qty) || 1
  );

  useEffect(() => {
    if (directItem) {
      setDirectQty(Number(directItem.quantity || directItem.qty) || 1);
    }
  }, [directItem?.id, directItem?.quantity, directItem?.qty, isOpen]);

  const safeDirectQty = Math.max(1, Number(directQty) || 1);

  const checkoutItems = isDirect
    ? [
        {
          id: directItem.productId || directItem.id,
          productId: directItem.productId || directItem.id,
          variantLabel: directItem.variantLabel || null,
          title: directItem.title,
          price: directItem.price,
          quantity: safeDirectQty,
        },
      ]
    : cartItems;

  const checkoutTotal = isDirect
    ? Number(directItem.price) * safeDirectQty
    : totalAmount;

  // Checkout Steps: 1 = Delivery Details, 2 = Payment Method & Bank QR
  const [step, setStep] = useState(1);

  // Form State (Always starts empty with clean placeholders so customers enter their own delivery details)
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [notes, setNotes] = useState('');

  // Payment State
  const [paymentMethod, setPaymentMethod] = useState('cod'); // 'cod' | 'bank' | 'koko' | 'helapay'
  const [paymentReceipt, setPaymentReceipt] = useState('');
  const [selectedCourierId, setSelectedCourierId] = useState('');

  // Store Settings (Dynamic Bank details, QR, WhatsApp, COD Area, Hotline)
  const [settings, setSettings] = useState({
    bankName: 'Bank Of Ceylon',
    accountName: 'TECHLA (PVT) LTD',
    accountNumber: '',
    branchName: '',
    bankQrCodeUrl: '',
    whatsappNumber: '94756404100',
    hotlinePhone: '+94 75 640 4100',
    paymentHotline: '+94 75 640 4100',
    codAvailableArea: 'Cash on Delivery Available',
    kokoInstructions: 'Pay in 3 interest-free monthly installments with Koko. Instant payment link provided after placing order.',
    helaPayInstructions: 'Scan LankaQR with any Sri Lankan bank app (Commercial, Sampath, BOC, HNB, FriMi) and send transfer slip to WhatsApp.',
    paymentOptions: { cod: true, bank: true, koko: true, helapay: true },
    deliverySettings: { showDeliveryCharges: true, couriers: [] },
  });

  const [loading, setLoading] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(null);
  const [error, setError] = useState('');
  const [copiedBankIdx, setCopiedBankIdx] = useState(null);
  const [enlargedQr, setEnlargedQr] = useState(null);

  // Reset form fields cleanly whenever the checkout modal is closed/reopened
  useEffect(() => {
    if (!isOpen) {
      setCustomerName('');
      setCustomerPhone('');
      setCustomerEmail('');
      setShippingAddress('');
      setNotes('');
      setPaymentReceipt('');
      setError('');
      setStep(1);
    }
  }, [isOpen]);

  // Fetch live store payment settings
  useEffect(() => {
    if (isOpen) {
      fetch(`${API_BASE_URL}/settings`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data) {
            setSettings((prev) => ({ ...prev, ...data }));
            const payOpts = data.paymentOptions || { cod: true, bank: true, koko: true, helapay: true };
            const firstEnabled = ['cod', 'bank', 'koko', 'helapay'].find((k) => payOpts[k] !== false) || 'bank';
            setPaymentMethod((curr) => (payOpts[curr] === false ? firstEnabled : curr));
            const activeCouriers = (data.deliverySettings?.couriers || []).filter(
              (c) => c && c.enabled !== false && c.name
            );
            if (activeCouriers.length > 0) {
              setSelectedCourierId((curr) => curr || activeCouriers[0].id);
            }
          }
        })
        .catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleNextToPayment = (e) => {
    e.preventDefault();
    if (!isValidName(customerName)) {
      setError('Please enter your full name (at least 2 letters).');
      return;
    }
    if (!isValidSriLankanPhone(customerPhone)) {
      setError('Please enter a valid Sri Lankan phone number (e.g. 0771234567 or +94771234567).');
      return;
    }
    if (customerEmail.trim() && !isValidEmail(customerEmail)) {
      setError('Please enter a valid email address or leave it blank.');
      return;
    }
    if (!isValidAddress(shippingAddress)) {
      setError('Please enter a complete delivery address (at least 8 characters, including city/town).');
      return;
    }
    setError('');
    setStep(2);
  };

  const handleBackToDetails = () => {
    setError('');
    setStep(1);
  };

  const activeCouriers = (settings.deliverySettings?.couriers || []).filter(
    (c) => c && c.enabled !== false && c.name
  );
  const showDeliveryCharges = settings.deliverySettings?.showDeliveryCharges !== false;
  const selectedCourier =
    activeCouriers.find((c) => c.id === selectedCourierId) || activeCouriers[0] || null;
  const activeDeliveryFee =
    selectedCourier && showDeliveryCharges
      ? Math.max(0, Number(selectedCourier.charge) || 0)
      : 0;
  const finalPayableTotal = checkoutTotal + activeDeliveryFee;
  const enabledPayOpts = {
    cod: settings.paymentOptions?.cod !== false,
    bank: settings.paymentOptions?.bank !== false,
    koko: settings.paymentOptions?.koko !== false,
    helapay: settings.paymentOptions?.helapay !== false,
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setError('');
    setLoading(true);

    const deliveryNoteTag = selectedCourier
      ? `[Courier: ${selectedCourier.name}${
          showDeliveryCharges && Number(selectedCourier.charge) > 0
            ? ` — LKR ${Number(selectedCourier.charge).toLocaleString()}`
            : ''
        }]`
      : '';
    const combinedNotes = [deliveryNoteTag, notes.trim()].filter(Boolean).join(' ');

    try {
      const payload = {
        customerName: customerName.trim(),
        customerPhone: cleanPhone(customerPhone),
        customerEmail: customerEmail.trim().toLowerCase(),
        shippingAddress: shippingAddress.trim(),
        notes: combinedNotes,
        paymentMethod,
        paymentReceipt,
        totalAmount: finalPayableTotal,
        items: checkoutItems.map((item) => ({
          productId: item.productId || (typeof item.id === 'string' && item.id.includes('__') ? item.id.split('__')[0] : item.id) || null,
          variantLabel: item.variantLabel || null,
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
      saveRecentOrder(data.order);
      if (!isDirect) {
        clearCart();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyAccount = (acc, idx) => {
    const details = `Bank: ${acc.bankName}\nAccount Name: ${acc.accountName}\nAccount No: ${acc.accountNumber}\nBranch: ${acc.branchName}`;
    navigator.clipboard?.writeText(details);
    setCopiedBankIdx(idx);
    setTimeout(() => setCopiedBankIdx(null), 2000);
  };

  const handleDone = () => {
    setOrderSuccess(null);
    setStep(1);
    onClose();
    setIsCartOpen(false);
  };

  const handleGoToTrackOrder = () => {
    const targetUrl = orderSuccess
      ? `/track-order?orderId=${orderSuccess.id.slice(0, 8).toUpperCase()}&phone=${encodeURIComponent(
          orderSuccess.customerPhone || ''
        )}`
      : '/track-order';
    setOrderSuccess(null);
    setStep(1);
    onClose();
    setIsCartOpen(false);
    if (typeof onNavigateAway === 'function') {
      onNavigateAway();
    }
    navigate(targetUrl);
  };

  const bankAccounts =
    Array.isArray(settings.bankAccounts) && settings.bankAccounts.length > 0
      ? settings.bankAccounts
      : settings.bankName || settings.accountNumber
      ? [
          {
            id: 'bank-1',
            bankName: settings.bankName || '',
            branchName: settings.branchName || '',
            accountName: settings.accountName || '',
            accountNumber: settings.accountNumber || '',
            qrImageUrl: settings.bankQrCodeUrl || '',
          },
        ]
      : [];

  const activeHotline = settings.paymentHotline || settings.hotlinePhone || '+94 75 640 4100';
  const hotlineNumbers = parsePhoneNumbers(activeHotline);
  const primaryHotline = hotlineNumbers[0] || activeHotline;
  const cleanWhatsappNum = String(settings.whatsappNumber || '94756404100').replace(/[^0-9]/g, '');

  const buildSlipWhatsAppUrl = () => {
    const itemsText = checkoutItems
      .map((i) => `${i.quantity || 1}x ${i.title}`)
      .join(', ');
    const methodLabel =
      paymentMethod === 'helapay'
        ? 'LankaQR'
        : paymentMethod === 'koko'
        ? 'Koko Pay (3x Installments)'
        : 'Bank Transfer / QR';
    const lines = [
      '*TECHLA (PVT) LTD - Payment Slip*',
      '',
      `Customer: ${customerName || 'Customer'}`,
      `Phone: ${customerPhone || '-'}`,
      `Items: ${itemsText}`,
      `Total: LKR ${Number(checkoutTotal).toLocaleString()}`,
      `Payment Method: ${methodLabel}`,
      ...(paymentReceipt.trim() ? [`Reference / Depositor: ${paymentReceipt.trim()}`] : []),
      '',
      'Please find my payment slip / screenshot attached below.',
    ];
    return `https://api.whatsapp.com/send?phone=${cleanWhatsappNum}&text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const modalEl = (
    <div
      className="fixed inset-0 flex items-center justify-center p-2.5 sm:p-4 overflow-hidden"
      style={{ zIndex: 10000 }}
    >
      <div className="fixed inset-0 bg-black/85 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-xl bg-white dark:bg-[#071126] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl z-10 animate-in fade-in zoom-in-95 max-h-[92dvh] overflow-y-auto my-auto">
        {/* Clean Top Modal Header Bar (Zero overlap with steps or badges on mobile & desktop) */}
        <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-200 dark:border-white/10">
          <span className="text-[10px] sm:text-xs font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-lg bg-techla-50 dark:bg-techla-500/20 text-techla-600 dark:text-cyan-300 inline-flex items-center gap-1.5">
            <i className={`fa-solid ${isDirect ? 'fa-bolt text-amber-500' : 'fa-bag-shopping'}`} />
            <span>{isDirect ? 'Direct Buy' : 'Checkout'}</span>
          </span>

          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-600 text-rose-600 dark:text-rose-400 hover:text-white border border-rose-500/20 text-xs font-extrabold flex items-center gap-1.5 transition-all active:scale-95 shrink-0"
            aria-label="Close Checkout"
          >
            <i className="fa-solid fa-xmark text-sm" />
            <span>Dismiss</span>
          </button>
        </div>

        {orderSuccess ? (
          <div className="text-center py-5 space-y-4">
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center text-3xl animate-bounce">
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

            {/* Crucial Instructions Banner */}
            <div className="p-4 rounded-2xl bg-amber-500/10 border-2 border-amber-500/30 text-xs text-slate-800 dark:text-slate-200 text-left space-y-2">
              <div className="font-black text-amber-700 dark:text-amber-400 flex items-center gap-1.5 text-xs sm:text-sm">
                <i className="fa-solid fa-bell text-amber-500" />
                <span>Next Step: Payment Confirmation</span>
              </div>
              
              {orderSuccess.paymentMethod !== 'cod' ? (
                <div className="space-y-1.5">
                  <p className="text-xs text-slate-700 dark:text-slate-300 font-semibold leading-relaxed">
                    📸 <strong>Please share your Bank Deposit Slip / Transaction Screenshot via WhatsApp.</strong>
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Send the payment receipt along with your Order Reference <strong>#{orderSuccess.id.slice(0, 8).toUpperCase()}</strong> to our official WhatsApp at <strong>+{cleanWhatsappNum}</strong> for priority order verification and dispatch.
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-xs text-emerald-800 dark:text-emerald-400 font-bold">
                    🚚 Cash on Delivery Available
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Pay upon physical delivery. Our dispatch representative will call or message your number <span className="font-bold">{orderSuccess.customerPhone}</span> to confirm the delivery schedule.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <a
                href={`https://wa.me/${cleanWhatsappNum}?text=${encodeURIComponent(
                  `Hi TECHLA, I placed Order #${orderSuccess.id.slice(0, 8).toUpperCase()} for LKR ${Number(checkoutTotal).toLocaleString()} via ${orderSuccess.paymentMethod?.toUpperCase()}. Here is my payment receipt / inquiry.`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition-all"
              >
                <i className="fa-brands fa-whatsapp text-base" />
                <span>WhatsApp Receipt / Slip</span>
              </a>
              <button
                type="button"
                onClick={handleGoToTrackOrder}
                className="flex-1 py-3 rounded-xl bg-techla-600 hover:bg-techla-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all"
              >
                <i className="fa-solid fa-truck-fast text-xs" />
                <span>Track Order Status</span>
              </button>
            </div>
            <button
              onClick={handleDone}
              className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 font-bold text-xs transition-all"
            >
              Continue Shopping
            </button>
          </div>
        ) : (
          <div>
            {/* Steps Progress Indicator */}
            <div className="flex items-center justify-center sm:justify-start gap-2 mb-4 pb-3 border-b border-slate-100 dark:border-white/5">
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
                Delivery Details
              </span>
              <i className="fa-solid fa-chevron-right text-[10px] text-slate-300 mx-0.5" />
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
                Payment & QR
              </span>
            </div>

            {/* Order Items Summary Strip */}
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 mb-4 text-xs space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 pr-2">
                  <span className="font-semibold text-slate-500 dark:text-slate-400 text-[10px] block">Items ({checkoutItems.length}):</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 truncate block text-xs">
                    {checkoutItems.map((i) => `${i.quantity || 1}x ${i.title}`).join(', ')}
                  </span>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] text-slate-400 block uppercase font-tech">Total Payable</span>
                  <span className="font-tech text-techla-600 dark:text-cyan-400 font-extrabold text-sm sm:text-base">
                    LKR {Number(finalPayableTotal).toLocaleString()}
                  </span>
                  {activeDeliveryFee > 0 && selectedCourier && (
                    <span className="text-[9px] text-sky-600 dark:text-cyan-300 font-bold block">
                      incl. {selectedCourier.name} (LKR {activeDeliveryFee.toLocaleString()})
                    </span>
                  )}
                </div>
              </div>

              {/* Editable Quantity Control inside Place Order for Direct Buy */}
              {isDirect && (
                <div className="pt-2 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    Order Quantity:
                  </span>
                  <div className="flex items-center border border-slate-300 dark:border-white/15 rounded-xl overflow-hidden bg-white dark:bg-white/10">
                    <button
                      type="button"
                      onClick={() => setDirectQty((q) => Math.max(1, (Number(q) || 1) - 1))}
                      className="w-8 h-8 flex items-center justify-center font-black text-sm text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-white/20 active:bg-slate-300"
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={999}
                      value={directQty}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') {
                          setDirectQty('');
                          return;
                        }
                        const parsed = parseInt(raw, 10);
                        if (!isNaN(parsed) && parsed >= 1) {
                          setDirectQty(Math.min(999, parsed));
                        }
                      }}
                      onBlur={() => {
                        if (!directQty || Number(directQty) < 1) setDirectQty(1);
                      }}
                      className="w-11 h-8 text-center font-tech font-extrabold text-xs text-slate-900 dark:text-white bg-white dark:bg-[#0b1833] border-x border-slate-300 dark:border-white/15 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      aria-label="Order quantity"
                    />
                    <button
                      type="button"
                      onClick={() => setDirectQty((q) => Math.min(999, (Number(q) || 1) + 1))}
                      className="w-8 h-8 flex items-center justify-center font-black text-sm text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-white/20 active:bg-slate-300"
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}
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
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Enter your full name"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-techla-500 transition-all"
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
                      placeholder="Enter phone number (e.g. 0771234567)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-techla-500 transition-all"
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
                    placeholder="Enter your email address"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-techla-500 transition-all"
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
                    placeholder="Call before delivery, pickup instructions..."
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

            {/* ===================== STEP 2: DELIVERY, PAYMENT METHOD & BANK / QR DETAILS ===================== */}
            {step === 2 && (
              <div className="space-y-4">
                {/* Courier Delivery Partner Strip (Always Visible — Pronto Lanka / Active Couriers) */}
                {activeCouriers.length > 0 && (
                  <div className="p-3 rounded-2xl bg-sky-50/70 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-800/40 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-sky-700 dark:text-cyan-300 flex items-center gap-1.5">
                        <i className="fa-solid fa-truck-fast text-sky-500" />
                        <span>Courier Delivery Partner</span>
                      </span>
                      {activeCouriers.length > 1 && (
                        <span className="text-[10px] text-slate-400">Select Courier</span>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      {activeCouriers.map((c) => {
                        const isPicked = (selectedCourier?.id || '') === c.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setSelectedCourierId(c.id)}
                            className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-all ${
                              isPicked
                                ? 'border-sky-500 bg-white dark:bg-[#071126] text-slate-900 dark:text-white shadow-2xs'
                                : 'border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/5 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <i className="fa-solid fa-box text-sky-500 text-xs shrink-0" />
                              <div>
                                <span className="font-extrabold text-xs block">{c.name}</span>
                                {c.eta && (
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                                    Est: {c.eta}
                                  </span>
                                )}
                              </div>
                            </div>
                            {showDeliveryCharges && (
                              <span className="font-tech font-black text-xs text-sky-600 dark:text-cyan-400 shrink-0">
                                {Number(c.charge) > 0 ? `+ LKR ${Number(c.charge).toLocaleString()}` : 'FREE'}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
                      <i className="fa-solid fa-wallet text-techla-500" />
                      <span>Select Payment Option:</span>
                    </h4>
                    <span className="text-[10px] text-slate-400">Step 2 of 2</span>
                  </div>

                  {/* Payment Options Grid (Respects Admin Enable/Disable Toggles) */}
                  <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                    {/* Option 1: Cash On Delivery (WITH MATALE AREA RESTRICTION BADGE) */}
                    {enabledPayOpts.cod && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cod')}
                      className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all relative overflow-hidden ${
                        paymentMethod === 'cod'
                          ? 'border-emerald-600 dark:border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <i className="fa-solid fa-truck-fast text-emerald-500 text-base" />
                        <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                          paymentMethod === 'cod' ? 'border-emerald-600 bg-emerald-600' : 'border-slate-300'
                        }`}>
                          {paymentMethod === 'cod' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </span>
                      </div>
                      <span className="font-extrabold text-xs text-slate-900 dark:text-white block">
                        Cash on Delivery
                      </span>
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 block">
                        Cash on Delivery Available
                      </span>
                    </button>
                    )}

                    {/* Option 2: Bank Transfer & LankaQR */}
                    {enabledPayOpts.bank && (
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
                        Direct Deposit / Slip
                      </span>
                    </button>
                    )}

                    {/* Option 3: Koko Pay (Buy Now Pay Later) */}
                    {enabledPayOpts.koko && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('koko')}
                      className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                        paymentMethod === 'koko'
                          ? 'border-violet-600 dark:border-violet-400 bg-violet-50/50 dark:bg-violet-950/20 ring-2 ring-violet-500/20'
                          : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-black uppercase bg-violet-600 text-white tracking-wider">
                          KOKO
                        </span>
                        <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                          paymentMethod === 'koko' ? 'border-violet-600 bg-violet-600' : 'border-slate-300'
                        }`}>
                          {paymentMethod === 'koko' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </span>
                      </div>
                      <span className="font-bold text-xs text-slate-900 dark:text-white block">
                        Koko Pay (3x)
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        3 Monthly Installments
                      </span>
                    </button>
                    )}

                    {/* Option 4: Pay with QR (LankaQR / HelaPay) */}
                    {enabledPayOpts.helapay && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('helapay')}
                      className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                        paymentMethod === 'helapay'
                          ? 'border-amber-500 dark:border-amber-400 bg-amber-50/50 dark:bg-amber-950/20 ring-2 ring-amber-500/20'
                          : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <img
                          src="/logos/lankaqr.png?v=2"
                          alt="LankaQR"
                          className="h-7 w-auto rounded object-contain bg-white border border-slate-200 px-1 py-0.5"
                        />
                        <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                          paymentMethod === 'helapay' ? 'border-amber-500 bg-amber-500' : 'border-slate-300'
                        }`}>
                          {paymentMethod === 'helapay' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </span>
                      </div>
                      <span className="font-bold text-xs text-slate-900 dark:text-white block">
                        Pay with QR (LankaQR)
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        Scan via Any SL Bank App
                      </span>
                    </button>
                    )}
                  </div>
                </div>

                {/* ===================== PAYMENT DETAILS CARD ===================== */}
                
                {/* 1. COD NOTICE */}
                {paymentMethod === 'cod' && (
                  <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-400/40 text-xs space-y-2">
                    <div className="flex items-center gap-2 font-black text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm">
                      <i className="fa-solid fa-circle-check text-emerald-500 text-base" />
                      <span>Cash on Delivery Available</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 text-[11px] leading-relaxed">
                      Pay in cash directly when your order is delivered to your doorstep. Our team will confirm your order by phone before dispatch.
                    </p>
                  </div>
                )}

                {/* 2. BANK TRANSFER & PAY WITH QR (UNLIMITED ACCOUNTS + REAL UPLOADED QRs ONLY) */}
                {(paymentMethod === 'bank' || paymentMethod === 'helapay') && (() => {
                  const isValidQr = (url) =>
                    typeof url === 'string' && (url.startsWith('data:image/') || /^https?:\/\//i.test(url));
                  const qrOnlyAccounts = bankAccounts.filter((acc) => isValidQr(acc.qrImageUrl));
                  const accountsToRender =
                    paymentMethod === 'helapay' && qrOnlyAccounts.length > 0 ? qrOnlyAccounts : bankAccounts;

                  return (
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-white/10">
                      <div className="flex items-center gap-2 font-black text-slate-900 dark:text-white">
                        <i className={`fa-solid ${paymentMethod === 'helapay' ? 'fa-qrcode text-amber-500' : 'fa-building-columns text-techla-500'} text-sm`} />
                        <span>
                          {paymentMethod === 'helapay'
                            ? 'Pay with QR (Scan with Any SL Banking App)'
                            : bankAccounts.length > 1
                            ? `Official Bank Accounts (${bankAccounts.length})`
                            : 'Official Bank Account Details'}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {/* Dedicated Permanent Official LankaQR Card when "Pay with QR (LankaQR)" is selected */}
                      {paymentMethod === 'helapay' && (
                        <div className="p-4 rounded-2xl bg-white dark:bg-[#071126] border-2 border-amber-400/60 shadow-sm flex flex-col items-center text-center space-y-2.5">
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] uppercase tracking-wider flex items-center gap-1">
                              <i className="fa-solid fa-qrcode text-[10px]" />
                              <span>Official LankaQR</span>
                            </span>
                            <span className="font-heading font-black text-xs text-slate-900 dark:text-white">
                              TECHLA (PVT) LTD
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setEnlargedQr({ bankName: 'Official TECHLA LankaQR', src: '/lanka-qr.jpg' })}
                            className="w-full max-w-[220px] aspect-square rounded-2xl bg-white border border-slate-200 p-2 shadow-sm hover:shadow-md hover:border-amber-400 transition-all cursor-zoom-in overflow-hidden flex items-center justify-center focus:outline-none"
                            title="Tap LankaQR to zoom"
                          >
                            <img
                              src="/lanka-qr.jpg"
                              alt="Official TECHLA LankaQR Code"
                              className="w-full h-full object-contain rounded-xl"
                            />
                          </button>
                          <a
                            href="/lanka-qr.jpg"
                            download="TECHLA-LankaQR.jpg"
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-800 dark:text-amber-300 font-extrabold text-[11px] transition-all active:scale-95"
                          >
                            <i className="fa-solid fa-download text-[10px]" />
                            <span>Download QR</span>
                          </a>
                          <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            Scan with any Sri Lankan banking app (BOC, Commercial, Sampath, HNB, FriMi, Genie) • Tap QR to Zoom
                          </p>
                        </div>
                      )}

                      {paymentMethod === 'bank' && accountsToRender.map((acc, idx) => {
                        const hasRealQr = isValidQr(acc.qrImageUrl);
                        const brand = getBankBrandMeta(acc.bankName);
                        return (
                        <div
                          key={acc.id || idx}
                          className="p-3 rounded-xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-white/10">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <span className="font-extrabold text-slate-900 dark:text-white text-xs flex items-center gap-2">
                                {isValidQr(acc.bankLogoUrl) || brand.defaultLogo ? (
                                  <img
                                    src={isValidQr(acc.bankLogoUrl) ? acc.bankLogoUrl : brand.defaultLogo}
                                    alt={acc.bankName || 'Bank'}
                                    className="h-6 w-auto max-w-[54px] rounded-md object-contain bg-white border border-slate-200 p-0.5 shrink-0"
                                  />
                                ) : (
                                  <span
                                    className={`px-1.5 py-0.5 rounded-md text-[9px] font-black border shrink-0 ${brand.bg} ${brand.text} ${brand.border}`}
                                  >
                                    {brand.short}
                                  </span>
                                )}
                                <span>{acc.bankName || 'Official Bank Account'}</span>
                              </span>
                              {hasRealQr && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-500/40 text-amber-800 dark:text-amber-300 text-[9px] font-black uppercase tracking-wider">
                                  <i className="fa-solid fa-qrcode text-[9px]" />
                                  <span>Pay with QR</span>
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyAccount(acc, idx)}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/10 text-[10px] font-bold text-techla-600 dark:text-cyan-400 hover:bg-slate-200 dark:hover:bg-white/20 transition-all flex items-center gap-1 active:scale-95 shrink-0"
                              title="Copy bank account number & details"
                            >
                              <i className="fa-solid fa-copy" />
                              <span>{copiedBankIdx === idx ? 'Copied!' : 'Copy No.'}</span>
                            </button>
                          </div>

                          <div className={`grid grid-cols-1 ${hasRealQr ? 'sm:grid-cols-12' : ''} gap-3 items-center`}>
                            {/* Bank Details Text */}
                            <div className={`${hasRealQr ? 'sm:col-span-7' : ''} space-y-1 text-[11px]`}>
                              {acc.accountName && (
                                <div>
                                  <span className="text-slate-400 text-[10px] block">ACCOUNT NAME:</span>
                                  <span className="font-extrabold text-slate-900 dark:text-white">{acc.accountName}</span>
                                </div>
                              )}
                              {acc.accountNumber && (
                                <div>
                                  <span className="text-slate-400 text-[10px] block">ACCOUNT NUMBER:</span>
                                  <span className="font-tech font-black text-sm text-techla-600 dark:text-cyan-400 tracking-wider">
                                    {acc.accountNumber}
                                  </span>
                                </div>
                              )}
                              {acc.branchName && (
                                <div>
                                  <span className="text-slate-400 text-[10px] block">BRANCH:</span>
                                  <span className="font-semibold text-slate-700 dark:text-slate-300">{acc.branchName}</span>
                                </div>
                              )}
                            </div>

                            {/* Show ONLY Real Admin-Uploaded QR Image filling the box — Tap to Zoom + Compact Download */}
                            {hasRealQr && (
                              <div className="sm:col-span-5 flex flex-col items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEnlargedQr({ bankName: acc.bankName, src: acc.qrImageUrl })}
                                  className="w-full max-w-[180px] aspect-square rounded-2xl bg-white border border-slate-200 dark:border-white/15 p-1.5 shadow-sm hover:shadow-md hover:border-techla-400 transition-all cursor-zoom-in overflow-hidden flex items-center justify-center focus:outline-none"
                                  title="Tap QR to zoom"
                                >
                                  <img
                                    src={acc.qrImageUrl}
                                    alt={`${acc.bankName || 'Bank'} Payment QR`}
                                    className="w-full h-full object-contain rounded-xl"
                                  />
                                </button>
                                <a
                                  href={acc.qrImageUrl}
                                  download={`${(acc.bankName || 'TECHLA-Bank').replace(/\s+/g, '-')}-QR.webp`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-techla-500/15 border border-slate-200 dark:border-white/15 text-techla-700 dark:text-cyan-400 font-extrabold text-[10px] transition-all active:scale-95"
                                >
                                  <i className="fa-solid fa-download text-[9px]" />
                                  <span>Download QR</span>
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                        );
                      })}
                    </div>

                    {/* Enlarged QR Lightbox Overlay */}
                    {enlargedQr && (
                      <div
                        className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
                        onClick={() => setEnlargedQr(null)}
                      >
                        <div
                          className="bg-white dark:bg-[#0b1429] p-5 rounded-3xl max-w-xs w-full text-center space-y-3 shadow-2xl border border-slate-200 dark:border-white/10"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-heading font-black text-sm text-slate-900 dark:text-white">
                              {enlargedQr.bankName || 'Payment QR Code'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setEnlargedQr(null)}
                              className="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center"
                            >
                              <i className="fa-solid fa-xmark text-xs" />
                            </button>
                          </div>
                          <img
                            src={enlargedQr.src}
                            alt="Enlarged Payment QR"
                            className="w-full max-w-[260px] mx-auto rounded-2xl bg-white p-2 border border-slate-200 object-contain"
                          />
                          <a
                            href={enlargedQr.src}
                            download={`${(enlargedQr.bankName || 'TECHLA-QR').replace(/\s+/g, '-')}.jpg`}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-techla-600 hover:bg-techla-500 text-white font-extrabold text-xs shadow-sm transition-all active:scale-95"
                          >
                            <i className="fa-solid fa-download text-[11px]" />
                            <span>Download QR</span>
                          </a>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Scan with any Sri Lankan banking app (LankaQR)
                          </p>
                        </div>
                      </div>
                    )}

                    {/* MANDATORY WHATSAPP RECEIPT NOTICE + DIRECT OPEN WHATSAPP BUTTON */}
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-800 dark:text-emerald-300 space-y-2">
                      <div className="font-black flex items-center gap-1.5">
                        <i className="fa-brands fa-whatsapp text-emerald-500 text-sm" />
                        <span>Send Deposit Slip / Receipt via WhatsApp:</span>
                      </div>
                      <p className="text-[10px] text-slate-600 dark:text-slate-300 leading-relaxed">
                        After completing your bank transfer or deposit, tap the button below to open WhatsApp and send the payment receipt / screenshot to <strong>+{cleanWhatsappNum}</strong>.
                      </p>
                      <a
                        href={buildSlipWhatsAppUrl()}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[11px] flex items-center justify-center gap-2 shadow-md shadow-emerald-500/20 transition-all active:scale-95"
                      >
                        <i className="fa-brands fa-whatsapp text-sm" />
                        <span>Open WhatsApp &amp; Send Bank Slip</span>
                        <i className="fa-solid fa-arrow-up-right-from-square text-[9px] opacity-80" />
                      </a>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Bank Transaction Ref / Depositor Name (Optional)
                      </label>
                      <input
                        type="text"
                        value={paymentReceipt}
                        onChange={(e) => setPaymentReceipt(e.target.value)}
                        placeholder="e.g. Ref # 992837 or Your Name"
                        className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-xs"
                      />
                    </div>
                  </div>
                  );
                })()}

                {/* 3. KOKO BUY NOW PAY LATER */}
                {paymentMethod === 'koko' && (
                  <div className="p-4 rounded-2xl bg-violet-50 dark:bg-violet-950/20 border border-violet-200 dark:border-violet-800/40 text-xs space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-violet-900 dark:text-violet-300 text-xs flex items-center gap-1.5">
                        <i className="fa-solid fa-credit-card" />
                        <span>Koko Buy Now Pay Later (3 Installments)</span>
                      </span>
                      <span className="font-tech font-black text-xs text-violet-700 dark:text-violet-300">
                        3 x LKR {Math.round(checkoutTotal / 3).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {settings.kokoInstructions || 'Pay the 1st installment today, and the remaining 2 installments over the next 60 days with 0% interest.'}
                    </p>
                    <div className="p-2.5 rounded-xl bg-white/80 dark:bg-white/5 border border-violet-200 dark:border-violet-800/30 text-[10px] text-slate-600 dark:text-slate-400 space-y-2">
                      <p>
                        📲 Your personalized Koko installment payment link will be sent to your WhatsApp ({customerPhone}) immediately upon confirmation.
                      </p>
                      <a
                        href={buildSlipWhatsAppUrl()}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[11px] flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95"
                      >
                        <i className="fa-brands fa-whatsapp text-sm" />
                        <span>Open WhatsApp for Koko Link / Slip</span>
                      </a>
                    </div>
                  </div>
                )}

                {/* ===================== DIRECT PAYMENT HOTLINE ASSISTANCE ===================== */}
                <div className="p-3 rounded-2xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/40 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                      <i className="fa-solid fa-headset text-sm" />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold uppercase tracking-wider">
                        Payment Assistance & Doubts?
                      </span>
                      <div className="font-black text-slate-900 dark:text-white text-xs flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span>Call Hotline:</span>
                        {hotlineNumbers.map((num, idx) => (
                          <React.Fragment key={idx}>
                            <a href={toTelHref(num)} className="hover:text-blue-600 dark:hover:text-cyan-400 hover:underline">
                              {num}
                            </a>
                            {idx < hotlineNumbers.length - 1 && (
                              <span className="text-slate-400 font-normal">/</span>
                            )}
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  </div>
                  <a
                    href={toTelHref(primaryHotline)}
                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all active:scale-95 shrink-0"
                  >
                    <i className="fa-solid fa-phone" />
                    <span>Call Now</span>
                  </a>
                </div>

                {/* Actions: Back & Confirm Order */}
                <div className="flex items-center gap-3 pt-1">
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
                        ? 'Confirm Order (Cash on Delivery)'
                        : paymentMethod === 'helapay'
                        ? 'Confirm Order (LankaQR)'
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

  return typeof document !== 'undefined'
    ? createPortal(modalEl, document.body)
    : modalEl;
}
