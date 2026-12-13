import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../constants/api';
import { getRecentOrders, saveRecentOrder, removeRecentOrder } from '../utils/recentOrders';

const STATUS_STEPS = [
  { key: 'PENDING', label: 'Order Placed', icon: 'fa-receipt' },
  { key: 'CONFIRMED', label: 'Confirmed', icon: 'fa-circle-check' },
  { key: 'PROCESSING', label: 'Processing', icon: 'fa-gears' },
  { key: 'SHIPPED', label: 'Shipped', icon: 'fa-truck-fast' },
  { key: 'DELIVERED', label: 'Delivered', icon: 'fa-box-open' },
];

const getStatusTag = (status) => {
  const map = {
    PENDING: {
      label: 'Pending',
      icon: 'fa-clock',
      cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    },
    CONFIRMED: {
      label: 'Confirmed',
      icon: 'fa-circle-check',
      cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    },
    PROCESSING: {
      label: 'Processing',
      icon: 'fa-gears',
      cls: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
    },
    SHIPPED: {
      label: 'Shipped',
      icon: 'fa-truck-fast',
      cls: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
    },
    DELIVERED: {
      label: 'Delivered / Completed',
      icon: 'fa-check-double',
      cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    },
    CANCELLED: {
      label: 'Cancelled',
      icon: 'fa-circle-xmark',
      cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    },
  };
  return map[status] || map.PENDING;
};

export default function OrderTrackingPage() {
  const { user, token, setIsAuthModalOpen } = useAuth();
  const [searchParams] = useSearchParams();

  // Guest Order Lookup State
  const [orderIdInput, setOrderIdInput] = useState(searchParams.get('orderId') || '');
  const [phoneInput, setPhoneInput] = useState(searchParams.get('phone') || '');
  const [trackedOrders, setTrackedOrders] = useState([]);
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [recentDeviceOrders, setRecentDeviceOrders] = useState(() => getRecentOrders());

  // Logged-in User Orders State
  const [myOrders, setMyOrders] = useState([]);
  const [myOrdersLoading, setMyOrdersLoading] = useState(false);

  // Active Review Form State (keyed by `${orderId}_${productId}`)
  const [openReviewKey, setOpenReviewKey] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewName, setReviewName] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewFeedbackMsg, setReviewFeedbackMsg] = useState({ key: '', type: '', text: '' });

  const fetchMyOrders = useCallback(async () => {
    if (!token) return;
    setMyOrdersLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/orders/my`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMyOrders(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to load my orders:', err);
    } finally {
      setMyOrdersLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (user && token) {
      fetchMyOrders();
    } else {
      setMyOrders([]);
    }
  }, [user, token, fetchMyOrders]);

  const runTrackLookup = useCallback(async (oid, ph) => {
    const cleanOid = String(oid || '').trim();
    const cleanPh = String(ph || '').trim();
    if (!cleanOid && !cleanPh) return;

    setTrackLoading(true);
    setTrackError('');
    try {
      const res = await fetch(`${API_BASE_URL}/orders/track`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: cleanOid, phone: cleanPh }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTrackedOrders([]);
        setTrackError(data.error || 'Order not found. Please check your Order ID or Phone Number.');
      } else {
        const list = Array.isArray(data.orders) && data.orders.length > 0 ? data.orders : [data];
        setTrackedOrders(list);
        if (list[0]) {
          saveRecentOrder(list[0]);
          setRecentDeviceOrders(getRecentOrders());
          // Auto-open the 1-5 Star Rating & Feedback form for the first unreviewed product on a DELIVERED order
          if (list[0].status === 'DELIVERED' && Array.isArray(list[0].items)) {
            const reviewedIds = new Set((list[0].reviews || []).map((r) => r.productId));
            const firstUnreviewed = list[0].items.find((i) => i.productId && !reviewedIds.has(i.productId));
            if (firstUnreviewed) {
              setOpenReviewKey(`${list[0].id}_${firstUnreviewed.productId}`);
              setReviewRating(5);
              setReviewName(list[0].customerName || '');
            }
          }
        }
      }
    } catch (err) {
      setTrackError('Network error while checking order status. Please try again.');
    } finally {
      setTrackLoading(false);
    }
  }, []);

  // Auto-lookup if customer arrived with ?orderId=... or ?phone=...
  useEffect(() => {
    const qOrderId = searchParams.get('orderId') || '';
    const qPhone = searchParams.get('phone') || '';
    if (qOrderId || qPhone) {
      if (qOrderId) setOrderIdInput(qOrderId);
      if (qPhone) setPhoneInput(qPhone);
      runTrackLookup(qOrderId, qPhone);
    }
  }, [searchParams, runTrackLookup]);

  const handleTrackSubmit = (e) => {
    e.preventDefault();
    if (!orderIdInput.trim() && !phoneInput.trim()) {
      setTrackError('Please enter either your Order ID or Phone Number.');
      return;
    }
    runTrackLookup(orderIdInput, phoneInput);
  };

  const handleOpenReview = (order, item) => {
    const key = `${order.id}_${item.productId}`;
    setOpenReviewKey(openReviewKey === key ? null : key);
    setReviewRating(5);
    setReviewComment('');
    setReviewName(order.customerName || user?.name || '');
    setReviewFeedbackMsg({ key: '', type: '', text: '' });
  };

  const handleSubmitReview = async (e, order, item) => {
    e.preventDefault();
    const key = `${order.id}_${item.productId}`;
    if (reviewComment.trim().length < 3) {
      setReviewFeedbackMsg({
        key,
        type: 'error',
        text: 'Please write a short feedback comment (at least 3 characters).',
      });
      return;
    }

    setReviewSubmitting(true);
    setReviewFeedbackMsg({ key: '', type: '', text: '' });

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${API_BASE_URL}/reviews`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          orderId: order.id,
          productId: item.productId,
          phone: phoneInput || order.customerPhone || '',
          rating: reviewRating,
          comment: reviewComment.trim(),
          customerName: reviewName.trim() || order.customerName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReviewFeedbackMsg({
          key,
          type: 'error',
          text: data.error || 'Could not submit feedback.',
        });
      } else {
        setReviewFeedbackMsg({
          key,
          type: 'success',
          text: 'Thank you! Your feedback was submitted and will appear under this product once Admin approves it.',
        });
        setOpenReviewKey(null);
        // Refresh orders to show the submitted review status immediately
        if (token) fetchMyOrders();
        if (trackedOrder && trackedOrder.id === order.id) {
          runTrackLookup(order.id, phoneInput || order.customerPhone);
        }
      }
    } catch (err) {
      setReviewFeedbackMsg({
        key,
        type: 'error',
        text: 'Network error while submitting feedback. Please try again.',
      });
    } finally {
      setReviewSubmitting(false);
    }
  };

  const renderOrderCard = (order) => {
    const badge = getStatusTag(order.status);
    const currentStepIdx = STATUS_STEPS.findIndex((s) => s.key === order.status);
    const isDelivered = order.status === 'DELIVERED';
    const isCancelled = order.status === 'CANCELLED';
    const existingReviews = Array.isArray(order.reviews) ? order.reviews : [];

    return (
      <div
        key={order.id}
        className="rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden"
      >
        {/* Top Order Header */}
        <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-white/5 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-white/[0.02]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-black text-techla-600 dark:text-cyan-400">
                Order #{order.id.slice(0, 8).toUpperCase()}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider border ${badge.cls}`}
              >
                <i className={`fa-solid ${badge.icon} text-[10px]`} />
                <span>{badge.label}</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Placed on {new Date(order.createdAt).toLocaleDateString()} • Payment:{' '}
              <strong className="uppercase">{order.paymentMethod || 'COD'}</strong>
            </p>
          </div>

          <div className="text-left sm:text-right">
            <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 block">
              Order Total
            </span>
            <span className="font-tech text-base sm:text-lg font-black text-slate-900 dark:text-white">
              LKR {Number(order.totalAmount || 0).toLocaleString()}
            </span>
          </div>
        </div>

        {/* Visual Progress Stepper */}
        {!isCancelled && (
          <div className="px-4 sm:px-6 py-4 border-b border-slate-100 dark:border-white/5">
            <div className="grid grid-cols-5 gap-1 sm:gap-2">
              {STATUS_STEPS.map((st, idx) => {
                const done = currentStepIdx >= idx;
                const active = currentStepIdx === idx;
                return (
                  <div key={st.key} className="flex flex-col items-center text-center relative">
                    <div
                      className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-xs transition-all ${
                        done
                          ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                          : 'bg-slate-100 dark:bg-white/10 text-slate-400'
                      } ${active ? 'ring-4 ring-emerald-500/25 scale-105' : ''}`}
                    >
                      <i className={`fa-solid ${st.icon}`} />
                    </div>
                    <span
                      className={`mt-1.5 text-[9px] sm:text-[11px] font-bold leading-tight ${
                        done ? 'text-slate-800 dark:text-white' : 'text-slate-400'
                      }`}
                    >
                      {st.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Ordered Items + Verified Review Actions */}
        <div className="p-4 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Ordered Products ({order.items?.length || 0})
            </h4>
            {isDelivered ? (
              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <i className="fa-solid fa-star text-amber-400" />
                <span>Order Delivered — You can now rate your products!</span>
              </span>
            ) : !isCancelled ? (
              <span className="text-[11px] font-medium text-slate-400">
                Product feedback unlocks once your order is delivered
              </span>
            ) : null}
          </div>

          <div className="space-y-3">
            {(order.items || []).map((item) => {
              const itemKey = `${order.id}_${item.productId}`;
              const submittedReview = item.productId
                ? existingReviews.find((r) => r.productId === item.productId)
                : null;
              const isFormOpen = openReviewKey === itemKey;
              const itemMsg = reviewFeedbackMsg.key === itemKey ? reviewFeedbackMsg : null;

              return (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-white dark:bg-[#0c1a36] border border-slate-200 dark:border-white/10 overflow-hidden shrink-0 flex items-center justify-center p-1">
                        {item.product?.image ? (
                          <img
                            src={item.product.image}
                            alt={item.title}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <i className="fa-solid fa-box text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h5 className="font-heading font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                          {item.title}
                        </h5>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Qty: {item.quantity} × LKR {Number(item.price || 0).toLocaleString()}
                        </p>
                      </div>
                    </div>

                    {/* Review Action / Status */}
                    <div className="shrink-0">
                      {submittedReview ? (
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#0c1a36] border border-slate-200 dark:border-white/10 text-xs">
                          <span className="text-amber-400 font-bold">
                            {'★'.repeat(submittedReview.rating)}
                          </span>
                          <span
                            className={`text-[10px] font-black uppercase tracking-wider ${
                              submittedReview.status === 'APPROVED'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : submittedReview.status === 'REJECTED'
                                ? 'text-rose-500'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {submittedReview.status === 'APPROVED'
                              ? '✓ Published on Store'
                              : submittedReview.status === 'REJECTED'
                              ? 'Not Published'
                              : '⏳ Pending Admin Approval'}
                          </span>
                        </div>
                      ) : isDelivered && item.productId ? (
                        <button
                          type="button"
                          onClick={() => handleOpenReview(order, item)}
                          className="w-full sm:w-auto px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs font-extrabold shadow-md shadow-amber-500/20 flex items-center justify-center gap-1.5 transition-all active:scale-95"
                        >
                          <i className="fa-solid fa-star text-[11px]" />
                          <span>{isFormOpen ? 'Close Form' : 'Write Verified Review'}</span>
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {/* Submitted Review Preview */}
                  {submittedReview && (
                    <div className="px-3 py-2 rounded-xl bg-white dark:bg-white/[0.03] border border-slate-100 dark:border-white/5 text-xs text-slate-600 dark:text-slate-300 italic">
                      “{submittedReview.comment}”
                    </div>
                  )}

                  {itemMsg && (
                    <div
                      className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
                        itemMsg.type === 'error'
                          ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                          : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                      }`}
                    >
                      <i
                        className={`fa-solid ${
                          itemMsg.type === 'error' ? 'fa-triangle-exclamation' : 'fa-circle-check'
                        }`}
                      />
                      <span>{itemMsg.text}</span>
                    </div>
                  )}

                  {/* Inline Verified Review Form */}
                  {isFormOpen && (
                    <form
                      onSubmit={(e) => handleSubmitReview(e, order, item)}
                      className="p-4 rounded-2xl bg-white dark:bg-[#071126] border-2 border-amber-400/40 space-y-3 animate-in fade-in duration-150"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wider">
                          Rate this product *
                        </label>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setReviewRating(star)}
                              className="p-1 transition-transform hover:scale-110 active:scale-95"
                              aria-label={`${star} star`}
                            >
                              <i
                                className={`fa-solid fa-star text-xl ${
                                  star <= reviewRating
                                    ? 'text-amber-400'
                                    : 'text-slate-300 dark:text-slate-700'
                                }`}
                              />
                            </button>
                          ))}
                          <span className="ml-1.5 text-xs font-black text-amber-600 dark:text-amber-400">
                            {reviewRating}.0 / 5
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                            Your Display Name
                          </label>
                          <input
                            type="text"
                            value={reviewName}
                            onChange={(e) => setReviewName(e.target.value)}
                            placeholder="Your name"
                            className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                          />
                        </div>
                        <div className="flex items-end">
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                            <i className="fa-solid fa-shield-check text-emerald-500 mr-1" />
                            Your review will be published with a <strong>Verified Purchase</strong> badge once approved by Admin.
                          </p>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                          Your Feedback / Experience *
                        </label>
                        <textarea
                          rows="3"
                          required
                          maxLength={600}
                          value={reviewComment}
                          onChange={(e) => setReviewComment(e.target.value)}
                          placeholder="How was the product quality, warranty, and delivery service?"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setOpenReviewKey(null)}
                          className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 text-xs font-bold"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={reviewSubmitting}
                          className="px-5 py-2 rounded-xl bg-gradient-to-r from-techla-600 to-blue-600 hover:from-techla-500 hover:to-blue-500 text-white text-xs font-black uppercase tracking-wider shadow-md disabled:opacity-50 flex items-center gap-1.5"
                        >
                          <i className={`fa-solid ${reviewSubmitting ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`} />
                          <span>{reviewSubmitting ? 'Submitting...' : 'Submit Feedback'}</span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-[75vh] py-6 sm:py-10 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-techla-600 dark:text-cyan-400 hover:underline mb-2"
          >
            <i className="fa-solid fa-arrow-left text-[10px]" />
            <span>Back to Home</span>
          </Link>
          <h1 className="font-heading text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
            Track Order &amp; Verified Feedback
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Check live order status updates and submit verified reviews for delivered products.
          </p>
        </div>

        {!user && (
          <button
            type="button"
            onClick={() => setIsAuthModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-techla-600 hover:bg-techla-700 text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-techla-500/20"
          >
            <i className="fa-solid fa-user" />
            <span>Sign In to View All My Orders</span>
          </button>
        )}
      </div>

      {/* Guest / Direct Order Lookup Box */}
      <form
        onSubmit={handleTrackSubmit}
        className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-techla-600 dark:text-cyan-400">
            <i className="fa-solid fa-magnifying-glass-location text-sm" />
            <span>Track Any Order (Guest or Registered)</span>
          </div>
          <span className="text-[11px] font-semibold text-slate-400">
            Enter either Order ID <strong>OR</strong> Phone Number
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5">
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              Order ID (e.g. #7A71A163)
            </label>
            <input
              type="text"
              value={orderIdInput}
              onChange={(e) => setOrderIdInput(e.target.value)}
              placeholder="Enter Order ID (Optional if Phone entered)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:border-techla-500"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              Phone Number Used
            </label>
            <input
              type="tel"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="e.g. 0771234567 (Optional if ID entered)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-techla-500"
            />
          </div>

          <div className="sm:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={trackLoading}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-techla-600 to-blue-600 hover:from-techla-500 hover:to-blue-500 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-techla-500/20 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <i className={`fa-solid ${trackLoading ? 'fa-spinner fa-spin' : 'fa-truck-fast'}`} />
              <span>{trackLoading ? 'Checking...' : 'Track Order'}</span>
            </button>
          </div>
        </div>

        {trackError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-2">
            <i className="fa-solid fa-triangle-exclamation" />
            <span>{trackError}</span>
          </div>
        )}
      </form>

      {/* Recent Guest Orders Saved on This Device (1-Click Track even if customer forgot Order ID!) */}
      {recentDeviceOrders.length > 0 && (
        <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <i className="fa-solid fa-clock-rotate-left text-techla-500" />
              <span>Recent Orders on This Device ({recentDeviceOrders.length})</span>
            </h2>
            <span className="text-[10px] font-semibold text-slate-400">
              Tap any order to check live status &amp; leave feedback
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {recentDeviceOrders.map((rec) => (
              <div
                key={rec.id || rec.shortId}
                className="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 hover:border-techla-500/50 transition-all flex items-center justify-between gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    setOrderIdInput(rec.shortId);
                    setPhoneInput(rec.phone);
                    runTrackLookup(rec.shortId, rec.phone);
                  }}
                  className="text-left min-w-0 flex-1 space-y-0.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-black text-techla-600 dark:text-cyan-400">
                      #{rec.shortId}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(rec.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                    {rec.itemSummary}
                  </p>
                  <p className="text-[11px] font-tech font-bold text-emerald-600 dark:text-emerald-400">
                    LKR {Number(rec.totalAmount || 0).toLocaleString()} • Check Status →
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setRecentDeviceOrders(removeRecentOrder(rec.id || rec.shortId))}
                  className="w-7 h-7 rounded-lg bg-slate-200/60 dark:bg-white/10 hover:bg-rose-500 hover:text-white text-slate-400 flex items-center justify-center shrink-0 transition-colors"
                  title="Remove from this device"
                  aria-label="Remove saved order"
                >
                  <i className="fa-solid fa-xmark text-xs" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tracked Order Result(s) */}
      {trackedOrders.length > 0 && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <h2 className="text-sm font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <i className="fa-solid fa-location-dot text-emerald-500" />
            <span>
              Tracked Order{trackedOrders.length > 1 ? ` Results (${trackedOrders.length})` : ' Result'}
            </span>
          </h2>
          {trackedOrders.map((ord) => renderOrderCard(ord))}
        </div>
      )}

      {/* Logged-In Customer Orders List */}
      {user && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <i className="fa-solid fa-bag-shopping text-techla-500" />
              <span>My Orders ({myOrders.length})</span>
            </h2>
            <button
              type="button"
              onClick={fetchMyOrders}
              className="text-xs font-bold text-techla-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
            >
              <i className="fa-solid fa-rotate text-[10px]" />
              <span>Refresh</span>
            </button>
          </div>

          {myOrdersLoading ? (
            <div className="p-8 text-center rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 text-slate-400 text-xs font-bold">
              <i className="fa-solid fa-spinner fa-spin mr-2" />
              Loading your orders...
            </div>
          ) : myOrders.length === 0 ? (
            <div className="p-10 text-center rounded-3xl bg-white dark:bg-[#071126] border-2 border-dashed border-slate-200 dark:border-white/10 space-y-2">
              <i className="fa-solid fa-box-open text-3xl text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                No orders linked to {user.email} yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Placed an order as a guest? Use the Track Order box above with your Order ID &amp; Phone!
              </p>
            </div>
          ) : (
            <div className="space-y-4">{myOrders.map((order) => renderOrderCard(order))}</div>
          )}
        </div>
      )}
    </div>
  );
}
