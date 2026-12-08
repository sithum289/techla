import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { fetchSettingsCached } from '../utils/storeCache';
import { API_BASE_URL } from '../constants/api';
import GuestCheckoutModal from './GuestCheckoutModal';
import QuotationModal from './QuotationModal';

export default function ProductDetailModal({ product, onClose }) {
  const { addToCart } = useCart();
  const [selectedImg, setSelectedImg] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [isDirectCheckoutOpen, setIsDirectCheckoutOpen] = useState(false);
  const [isQuotationOpen, setIsQuotationOpen] = useState(false);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [whatsappNum, setWhatsappNum] = useState('94771234567');
  const [reviewsData, setReviewsData] = useState({ reviews: [], averageRating: 0, totalCount: 0 });
  const [loadingReviews, setLoadingReviews] = useState(false);

  useEffect(() => {
    fetchSettingsCached()
      .then((data) => {
        if (data?.whatsappNumber) {
          setWhatsappNum(data.whatsappNumber.replace(/[^0-9]/g, ''));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!product?.id) return;
    let active = true;
    setLoadingReviews(true);
    fetch(`${API_BASE_URL}/reviews/product/${product.id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setReviewsData({
            reviews: Array.isArray(data.reviews) ? data.reviews : [],
            averageRating: Number(data.averageRating || 0),
            totalCount: Number(data.totalCount || 0),
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingReviews(false);
      });
    return () => {
      active = false;
    };
  }, [product?.id]);

  // Close on Escape key and lock body scroll
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isZoomOpen) {
          setIsZoomOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, isZoomOpen]);

  if (!product) return null;

  const title = product.title || product.name || 'Product Details';
  const category = product.category || product.catLabel || 'Electronics';
  const brand = product.brand || 'Authorized Agent';
  const price = Number(product.price) || 0;
  const originalPrice = product.originalPrice ? Number(product.originalPrice) : null;
  const discount = product.discount || (originalPrice && originalPrice > price
    ? Math.round(((originalPrice - price) / originalPrice) * 100)
    : null);

  const gallery = (Array.isArray(product.images) && product.images.length > 0)
    ? product.images
    : (Array.isArray(product.gallery) && product.gallery.length > 0)
      ? product.gallery
      : [product.image || 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1200&q=80'];

  const handleWhatsAppOrder = () => {
    const msg = `*🛒 DIRECT INQUIRY - TECHLA*%0A-------------------------------------%0A` +
      `*Product:* ${encodeURIComponent(title)}%0A` +
      `*Category:* ${encodeURIComponent(category)}%0A` +
      `*Brand:* ${encodeURIComponent(brand)}%0A` +
      `*Quantity:* ${quantity}%0A` +
      `*Unit Price:* LKR ${price.toLocaleString()}%0A` +
      `*Total Estimate:* LKR ${(price * quantity).toLocaleString()}%0A%0A` +
      `Please confirm immediate availability, agent warranty terms, and delivery options to my address.`;

    window.open(`https://wa.me/${whatsappNum}?text=${msg}`, '_blank');
  };

  // Add to cart with toast feedback (Does NOT open cart drawer)
  const safeQty = Math.max(1, Number(quantity) || 1);

  const handleAddToCart = () => {
    addToCart(
      {
        id: product.id,
        title: title,
        price: price,
        image: gallery[0] || product.image,
        quantity: safeQty,
        qty: safeQty,
      },
      false
    );
    onClose();
  };

  // Place Order / Buy Now (Bypasses Cart, opens Direct Checkout immediately)
  const handleDirectBuyNow = () => {
    setIsDirectCheckoutOpen(true);
  };

  const modalContent = (
    <>
      <div
        className="fixed inset-0 flex items-center justify-center p-2.5 sm:p-5 overflow-hidden"
        style={{ zIndex: 9999 }}
      >
        {/* Dim Backdrop - Clicking anywhere outside closes the popup */}
        <div
          className="fixed inset-0 bg-black/85 backdrop-blur-md transition-opacity cursor-pointer"
          onClick={onClose}
        />

        {/* Modal Window Container */}
        <div className="relative w-full max-w-4xl bg-white dark:bg-[#071126] text-slate-900 dark:text-white border border-slate-200 dark:border-white/10 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden z-10 flex flex-col max-h-[92dvh] animate-in fade-in zoom-in-95 duration-150">
          
          {/* Sticky Header Bar (ALWAYS visible above Navbar on Mobile & Desktop) */}
          <div className="px-4 py-3 sm:px-6 sm:py-3.5 bg-slate-50 dark:bg-[#050b18] border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-techla-50 dark:bg-techla-500/20 text-techla-600 dark:text-cyan-400 truncate max-w-[130px] sm:max-w-none">
                {category}
              </span>
              <span className="text-slate-300 dark:text-slate-600">/</span>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate max-w-[90px] sm:max-w-[200px]">
                {brand}
              </span>
            </div>

            {/* Prominent In-Modal Close / Dismiss Button */}
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-600 text-rose-600 dark:text-rose-400 hover:text-white border border-rose-500/20 text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 active:scale-95"
              aria-label="Close product details"
            >
              <i className="fa-solid fa-xmark text-sm" />
              <span>Dismiss</span>
            </button>
          </div>

          {/* Scrollable Modal Content */}
          <div className="p-4 sm:p-6 md:p-8 overflow-y-auto space-y-6 flex-1">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-8 items-start">
              
              {/* Product Gallery Left */}
              <div className="md:col-span-6 space-y-3">
                {/* Main Image Showcase with Click-to-Zoom */}
                <div
                  onClick={() => setIsZoomOpen(true)}
                  className="relative rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/90 dark:border-white/10 overflow-hidden flex items-center justify-center aspect-square max-h-[320px] sm:max-h-[360px] p-4 mx-auto w-full cursor-zoom-in group"
                  title="Click to view full screen"
                >
                  <span className={`absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider text-white shadow ${
                    product.inStock === false ? 'bg-rose-500' : 'bg-emerald-500'
                  }`}>
                    {product.inStock === false ? 'Sold Out' : 'In Stock'}
                  </span>

                  {discount && (
                    <span className="absolute top-2.5 right-2.5 z-10 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 shadow">
                      {discount}% OFF
                    </span>
                  )}

                  <img
                    src={gallery[selectedImg] || product.image}
                    alt={title}
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                  />

                  {/* Visual Fullscreen Hint Overlay */}
                  <div className="absolute bottom-2.5 right-2.5 px-2 py-1 rounded-lg bg-black/60 backdrop-blur-sm text-white text-[10px] font-bold flex items-center gap-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
                    <i className="fa-solid fa-expand text-[10px]" />
                    <span>Touch / Click to Fullscreen</span>
                  </div>
                </div>

                {/* Thumbnails if multiple images */}
                {gallery.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none justify-center">
                    {gallery.map((imgUrl, idx) => (
                      <button
                        key={idx}
                        onClick={() => setSelectedImg(idx)}
                        className={`w-14 h-14 rounded-xl overflow-hidden border-2 transition-all shrink-0 bg-slate-50 dark:bg-white/5 p-1 ${
                          selectedImg === idx
                            ? 'border-techla-500 scale-105 shadow-md ring-2 ring-techla-500/20'
                            : 'border-slate-200 dark:border-white/10 opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img src={imgUrl} alt="thumbnail" className="w-full h-full object-contain rounded-lg" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Product Info & Purchase Buttons Right */}
              <div className="md:col-span-6 space-y-4">
                <div>
                  <span className="text-[10px] font-bold text-techla-600 dark:text-cyan-400 uppercase tracking-widest block mb-1">
                    {brand} Authorized Sourced
                  </span>
                  <h3 className="font-heading text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-snug">
                    {title}
                  </h3>
                  {reviewsData.totalCount > 0 && (
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <div className="flex items-center gap-0.5 text-amber-400 text-xs">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <i
                            key={star}
                            className={`fa-solid fa-star ${
                              star <= Math.round(reviewsData.averageRating)
                                ? 'text-amber-400'
                                : 'text-slate-300 dark:text-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                        {reviewsData.averageRating.toFixed(1)}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        ({reviewsData.totalCount} Verified Review{reviewsData.totalCount === 1 ? '' : 's'})
                      </span>
                    </div>
                  )}
                </div>

                {/* Price Display */}
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                    Verified Offer Rate
                  </span>
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-tech text-2xl font-black text-techla-600 dark:text-cyan-400">
                      LKR {price.toLocaleString()}
                    </span>
                    {originalPrice && originalPrice > price && (
                      <span className="font-tech text-xs text-slate-400 line-through">
                        LKR {originalPrice.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 pt-0.5">
                    <i className="fa-solid fa-shield-check" />
                    <span>{product.condition || 'Official Company Warranty Included'}</span>
                  </div>
                </div>

                {/* Quantity Controller (Touch-friendly buttons + direct numeric input) */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs py-1">
                  <span className="font-bold text-slate-700 dark:text-slate-300">Quantity:</span>
                  <div className="flex items-center gap-2.5">
                    <div className="flex items-center border border-slate-300 dark:border-white/15 rounded-xl overflow-hidden bg-slate-100 dark:bg-white/10">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, (Number(q) || 1) - 1))}
                        className="w-9 h-9 flex items-center justify-center font-black text-base text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-white/20 active:bg-slate-300 transition-colors select-none"
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={999}
                        value={quantity}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            setQuantity('');
                            return;
                          }
                          const parsed = parseInt(raw, 10);
                          if (!isNaN(parsed) && parsed >= 1) {
                            setQuantity(Math.min(999, parsed));
                          }
                        }}
                        onBlur={() => {
                          if (!quantity || Number(quantity) < 1) setQuantity(1);
                        }}
                        className="w-12 h-9 text-center font-tech font-extrabold text-sm text-slate-900 dark:text-white bg-white dark:bg-[#0b1833] border-x border-slate-300 dark:border-white/15 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        aria-label="Quantity"
                      />
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(999, (Number(q) || 1) + 1))}
                        className="w-9 h-9 flex items-center justify-center font-black text-base text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-white/20 active:bg-slate-300 transition-colors select-none"
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>
                    <span className="text-slate-600 dark:text-slate-300 font-tech font-bold text-xs whitespace-nowrap">
                      = LKR {(price * (Number(quantity) || 1)).toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Action Buttons: Buy Now (Direct Checkout) + Add to Cart + WhatsApp */}
                <div className="space-y-2 pt-1">
                  {/* DIRECT PLACE ORDER BUTTON - Bypasses Cart Drawer Completely */}
                  <button
                    onClick={handleDirectBuyNow}
                    disabled={product.inStock === false}
                    className={`w-full py-3.5 px-4 rounded-xl text-white font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl transition-all transform active:scale-95 ${
                      product.inStock === false
                        ? 'bg-slate-400 cursor-not-allowed opacity-60'
                        : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-500/25'
                    }`}
                  >
                    <i className="fa-solid fa-bolt text-sm text-amber-300" />
                    <span>{product.inStock === false ? 'Out of Stock' : 'Buy Now / Place Order'}</span>
                  </button>

                  {/* SENSE.LK STYLE ADD TO CART - Shows "Added to Cart" Toast Feedback */}
                  <button
                    onClick={handleAddToCart}
                    disabled={product.inStock === false}
                    className={`w-full py-2.5 px-4 rounded-xl text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                      product.inStock === false
                        ? 'bg-slate-400 cursor-not-allowed opacity-60'
                        : 'bg-techla-600 hover:bg-techla-700 shadow-md shadow-techla-500/20 active:scale-95'
                    }`}
                  >
                    <i className="fa-solid fa-cart-plus" />
                    <span>Add to Cart</span>
                  </button>

                  {/* WHATSAPP INQUIRE & QUOTATION BUTTONS */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={handleWhatsAppOrder}
                      className="py-2.5 px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                    >
                      <i className="fa-brands fa-whatsapp text-sm" />
                      <span>WhatsApp</span>
                    </button>

                    {/* SENSE.LK STYLE FORMAL QUOTATION BUTTON */}
                    <button
                      onClick={() => setIsQuotationOpen(true)}
                      className="py-2.5 px-3 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-cyan-400 border border-blue-500/30 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      title="Download Official PDF Quotation for Office / Loans"
                    >
                      <i className="fa-solid fa-file-invoice text-sm" />
                      <span>Get Quotation</span>
                    </button>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 text-[11px] flex items-center gap-2">
                  <i className="fa-solid fa-truck-fast text-techla-500" />
                  <span>Cash on Delivery (Island-wide) & Pickup Available</span>
                </div>
              </div>

            </div>

            {/* Description / Overview Section */}
            {product.description && (
              <div className="border-t border-slate-200 dark:border-white/10 pt-4">
                <h4 className="font-heading font-bold text-xs sm:text-sm text-slate-900 dark:text-white mb-1.5">
                  Overview & Key Specifications
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {product.description}
                </p>
              </div>
            )}

            {/* Verified Customer Reviews & Feedback Section (Admin Approved Only) */}
            <div className="border-t border-slate-200 dark:border-white/10 pt-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h4 className="font-heading font-black text-xs sm:text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                    <i className="fa-solid fa-star text-amber-400" />
                    <span>Verified Customer Reviews</span>
                  </h4>
                  {reviewsData.totalCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-black">
                      {reviewsData.averageRating.toFixed(1)} ★ ({reviewsData.totalCount})
                    </span>
                  )}
                </div>

                <Link
                  to="/track-order"
                  onClick={onClose}
                  className="text-[11px] font-bold text-techla-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
                >
                  <span>Bought this? Leave feedback</span>
                  <i className="fa-solid fa-arrow-right text-[9px]" />
                </Link>
              </div>

              {loadingReviews ? (
                <div className="text-xs text-slate-400 py-2">
                  <i className="fa-solid fa-spinner fa-spin mr-1.5" />
                  Loading verified reviews...
                </div>
              ) : reviewsData.reviews.length === 0 ? (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-dashed border-slate-200 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span>No verified customer reviews yet for this product.</span>
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                    ✓ Only real delivered buyers can post reviews
                  </span>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {reviewsData.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-techla-600/15 text-techla-700 dark:text-cyan-300 font-black text-xs flex items-center justify-center uppercase">
                            {(rev.customerName || 'C').charAt(0)}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                                {rev.customerName}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[9px] font-black uppercase tracking-wider">
                                ✓ Verified Purchase
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400">
                              {new Date(rev.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 text-amber-400 text-[11px]">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <i
                              key={star}
                              className={`fa-solid fa-star ${
                                star <= Number(rev.rating || 5)
                                  ? 'text-amber-400'
                                  : 'text-slate-300 dark:text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed pl-9">
                        {rev.comment}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Direct Buy Now Checkout Modal (Bypasses Cart Drawer) */}
      <GuestCheckoutModal
        isOpen={isDirectCheckoutOpen}
        directItem={{
          id: product.id,
          title: title,
          price: price,
          quantity: safeQty,
          qty: safeQty,
        }}
        onClose={() => {
          setIsDirectCheckoutOpen(false);
          onClose();
        }}
      />

      {/* Official Quotation Modal for Single Item */}
      <QuotationModal
        isOpen={isQuotationOpen}
        onClose={() => setIsQuotationOpen(false)}
        items={[
          {
            title: title,
            price: price,
            quantity: safeQty,
            condition: product.condition,
          },
        ]}
        totalAmount={price * safeQty}
      />

      {/* FULLSCREEN LIGHTBOX IMAGE VIEWER (Touch / Click Full View - Portaled directly to document.body) */}
      {isZoomOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 select-none animate-in fade-in duration-150"
          style={{ zIndex: 999999, backgroundColor: 'rgba(0, 0, 0, 0.95)' }}
        >
          {/* Dim Backdrop Click to Close */}
          <div
            className="absolute inset-0 cursor-pointer"
            onClick={() => setIsZoomOpen(false)}
            title="Click anywhere to close full screen"
          />

          {/* 1. ULTRA HIGH VISIBILITY FIXED CLOSE BUTTON (Top-Right) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsZoomOpen(false);
            }}
            className="fixed top-4 right-4 sm:top-6 sm:right-6 px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 active:scale-90 text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-[0_10px_35px_rgba(225,29,72,0.8)] border-2 border-white cursor-pointer transition-all"
            style={{ zIndex: 1000000 }}
            title="Back to Product Details (Esc)"
          >
            <i className="fa-solid fa-xmark text-base" />
            <span>CLOSE (✕)</span>
          </button>

          {/* 2. Top-Left Back Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsZoomOpen(false);
            }}
            className="fixed top-4 left-4 sm:top-6 sm:left-6 px-4 py-2 rounded-full bg-slate-800/90 hover:bg-slate-700 text-white font-bold text-xs sm:text-sm flex items-center gap-2 border border-white/20 shadow-lg cursor-pointer transition-all"
            style={{ zIndex: 1000000 }}
          >
            <i className="fa-solid fa-arrow-left text-xs" />
            <span>Back to Store</span>
          </button>

          {/* 3. Center Content Container */}
          <div className="relative w-full h-full flex flex-col items-center justify-between p-4 sm:p-6 pointer-events-none">
            {/* Image Counter Info */}
            <div className="pt-2 text-center pointer-events-auto">
              <span className="text-xs text-white/80 bg-white/10 px-3 py-1 rounded-full font-mono border border-white/10">
                {selectedImg + 1} / {gallery.length} • {title}
              </span>
            </div>

            {/* Main Fullscreen Image Area with Prev/Next Controls */}
            <div className="relative w-full flex-1 flex items-center justify-center my-auto pointer-events-auto">
              {gallery.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedImg((prev) => (prev > 0 ? prev - 1 : gallery.length - 1));
                  }}
                  className="absolute left-2 sm:left-6 z-20 w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-black/60 hover:bg-black/90 active:scale-90 text-white flex items-center justify-center backdrop-blur-md border border-white/20 shadow-xl transition-all cursor-pointer"
                  aria-label="Previous photo"
                >
                  <i className="fa-solid fa-chevron-left text-base sm:text-xl" />
                </button>
              )}

              <div
                className="relative max-w-full max-h-[75vh] flex items-center justify-center p-2 cursor-default"
                onClick={(e) => e.stopPropagation()}
              >
                <img
                  src={gallery[selectedImg] || product.image}
                  alt={title}
                  className="max-w-full max-h-[75vh] object-contain rounded-2xl shadow-2xl transition-all select-none"
                />
              </div>

              {gallery.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedImg((prev) => (prev < gallery.length - 1 ? prev + 1 : 0));
                  }}
                  className="absolute right-2 sm:right-6 z-20 w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-black/60 hover:bg-black/90 active:scale-90 text-white flex items-center justify-center backdrop-blur-md border border-white/20 shadow-xl transition-all cursor-pointer"
                  aria-label="Next photo"
                >
                  <i className="fa-solid fa-chevron-right text-base sm:text-xl" />
                </button>
              )}
            </div>

            {/* Bottom Thumbnails Strip in Lightbox */}
            {gallery.length > 1 && (
              <div
                className="flex gap-2 overflow-x-auto p-2 scrollbar-none max-w-xl mx-auto shrink-0 justify-center pointer-events-auto"
                onClick={(e) => e.stopPropagation()}
              >
                {gallery.map((imgUrl, idx) => (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => setSelectedImg(idx)}
                    className={`w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border-2 transition-all shrink-0 bg-white/5 p-1 ${
                      selectedImg === idx
                        ? 'border-cyan-400 scale-105 shadow-lg ring-2 ring-cyan-400/50'
                        : 'border-white/10 opacity-50 hover:opacity-100'
                    }`}
                  >
                    <img src={imgUrl} alt="zoom thumbnail" className="w-full h-full object-contain rounded-lg" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
}
