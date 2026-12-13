import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { fetchSettingsCached, getCachedProducts, fetchProductsCached } from '../utils/storeCache';
import { API_BASE_URL } from '../constants/api';
import GuestCheckoutModal from './GuestCheckoutModal';
import QuotationModal from './QuotationModal';
import { parsePhoneNumbers, toTelHref } from '../utils/phoneHelpers';
import { getBankBrandMeta } from '../utils/bankBrandHelper';

export default function ProductDetailModal({ product: initialProduct, initialVariantIdx = 0, onClose }) {
  const { addToCart } = useCart();
  const scrollContainerRef = useRef(null);
  const galleryTouchStartX = useRef(null);
  const pushedHistoryRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const subModalStateRef = useRef({
    isZoomOpen: false,
    isQuotationOpen: false,
    isDirectCheckoutOpen: false,
  });
  const [product, setProduct] = useState(initialProduct);
  const [allProducts, setAllProducts] = useState(() => getCachedProducts() || []);
  const [selectedImg, setSelectedImg] = useState(0);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(initialVariantIdx);
  const [quantity, setQuantity] = useState(1);
  const [isDirectCheckoutOpen, setIsDirectCheckoutOpen] = useState(false);
  const [isQuotationOpen, setIsQuotationOpen] = useState(false);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [openMobileSection, setOpenMobileSection] = useState(null);
  const toggleMobileSection = (key) =>
    setOpenMobileSection((prev) => (prev === key ? null : key));
  const [whatsappNum, setWhatsappNum] = useState('94756404100');
  const [storeSettings, setStoreSettings] = useState({
    hotlinePhone: '+94 75 640 4100',
    showroomAddress: 'No. 13/6, Nugapitiya, Matale',
    codAvailableArea: 'Cash on Delivery Available',
    bankName: 'Bank Of Ceylon',
    bankAccounts: [],
    paymentOptions: { cod: true, bank: true, koko: true, helapay: true },
    deliverySettings: { showDeliveryCharges: true, couriers: [] },
    kokoEnabled: true,
    helaPayEnabled: true,
  });
  const [reviewsData, setReviewsData] = useState({ reviews: [], averageRating: 0, totalCount: 0 });
  const [loadingReviews, setLoadingReviews] = useState(false);

  useEffect(() => {
    fetchSettingsCached()
      .then((data) => {
        if (data) {
          if (data.whatsappNumber) {
            setWhatsappNum(data.whatsappNumber.replace(/[^0-9]/g, ''));
          }
          const payOpts = {
            cod: data.paymentOptions?.cod !== false,
            bank: data.paymentOptions?.bank !== false,
            koko: data.paymentOptions?.koko !== false,
            helapay: data.paymentOptions?.helapay !== false,
          };
          setStoreSettings((prev) => ({
            ...prev,
            hotlinePhone: data.hotlinePhone || data.paymentHotline || prev.hotlinePhone,
            showroomAddress: data.showroomAddress || prev.showroomAddress,
            codAvailableArea: data.codAvailableArea || prev.codAvailableArea,
            bankName: data.bankName || prev.bankName,
            bankAccounts: Array.isArray(data.bankAccounts) ? data.bankAccounts : prev.bankAccounts,
            paymentOptions: payOpts,
            deliverySettings: data.deliverySettings || prev.deliverySettings,
            kokoEnabled: payOpts.koko,
            helaPayEnabled: payOpts.helapay,
          }));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setProduct(initialProduct);
    setSelectedImg(0);
    setSelectedVariantIdx(initialVariantIdx || 0);
    setQuantity(1);
    setOpenMobileSection(null);
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [initialProduct?.id, initialVariantIdx]);

  useEffect(() => {
    fetchProductsCached()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) setAllProducts(list);
      })
      .catch(() => {});
  }, []);

  const recommendedProducts = useMemo(() => {
    if (!product || !Array.isArray(allProducts) || allProducts.length === 0) return [];
    const others = allProducts.filter((p) => p && p.id !== product.id && p.inStock !== false);
    const curCat = (product.category || '').toLowerCase();
    const curPrice = Number(product.price) || 0;

    // Smart priority:
    // 1. Cross-sell Hardware Kit first if viewing a Desktop CPU Only
    const picks = [];
    const seen = new Set();
    const addPick = (item) => {
      if (!item || seen.has(item.id) || picks.length >= 8) return;
      seen.add(item.id);
      picks.push(item);
    };

    if (curCat === 'desktop cpus') {
      others
        .filter((p) => (p.category || '').toLowerCase() === 'computer hardware & parts')
        .forEach(addPick);
    }

    // 2. Same category sorted by closest price
    const sameCat = others
      .filter((p) => (p.category || '').toLowerCase() === curCat)
      .sort((a, b) => Math.abs((Number(a.price) || 0) - curPrice) - Math.abs((Number(b.price) || 0) - curPrice));
    sameCat.slice(0, 6).forEach(addPick);

    // 3. Cross-sell complementary category (e.g. Full Sets <-> Desktop CPUs) or featured items
    const featuredRest = others
      .filter((p) => !seen.has(p.id))
      .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
    featuredRest.forEach(addPick);

    return picks.slice(0, 8);
  }, [product, allProducts]);

  const handleSelectRecommended = (recItem) => {
    setProduct(recItem);
    setSelectedImg(0);
    setSelectedVariantIdx(0);
    setQuantity(1);
    setOpenMobileSection(null);
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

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

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    subModalStateRef.current = {
      isZoomOpen,
      isQuotationOpen,
      isDirectCheckoutOpen,
    };
  }, [isZoomOpen, isQuotationOpen, isDirectCheckoutOpen]);

  // Support Android/iOS hardware Back button & browser Back gesture:
  // Pressing phone Back closes any open sub-modal or the product view and returns cleanly to the catalog!
  useEffect(() => {
    if (!window.history.state?.techlaProductModal) {
      window.history.pushState(
        { ...(window.history.state || {}), techlaProductModal: true },
        '',
        window.location.href
      );
    }
    pushedHistoryRef.current = true;

    const handlePopState = () => {
      const {
        isZoomOpen: zoom,
        isQuotationOpen: quote,
        isDirectCheckoutOpen: checkout,
      } = subModalStateRef.current;

      if (zoom) {
        setIsZoomOpen(false);
        window.history.pushState(
          { ...(window.history.state || {}), techlaProductModal: true },
          '',
          window.location.href
        );
        return;
      }
      if (quote) {
        setIsQuotationOpen(false);
        window.history.pushState(
          { ...(window.history.state || {}), techlaProductModal: true },
          '',
          window.location.href
        );
        return;
      }
      if (checkout) {
        setIsDirectCheckoutOpen(false);
        window.history.pushState(
          { ...(window.history.state || {}), techlaProductModal: true },
          '',
          window.location.href
        );
        return;
      }

      pushedHistoryRef.current = false;
      onCloseRef.current?.();
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const handleClose = () => {
    if (pushedHistoryRef.current && window.history.state?.techlaProductModal) {
      window.history.back();
    } else {
      onClose();
    }
  };

  // Close on Escape key and lock body scroll
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isZoomOpen) {
          setIsZoomOpen(false);
        } else if (isQuotationOpen) {
          setIsQuotationOpen(false);
        } else if (isDirectCheckoutOpen) {
          setIsDirectCheckoutOpen(false);
        } else {
          handleClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, isZoomOpen, isQuotationOpen, isDirectCheckoutOpen]);

  if (!product) return null;

  const title = product.title || product.name || 'Product Details';
  const category = product.category || product.catLabel || 'Electronics';
  const brand = product.brand || 'Authorized Agent';
  const variants = Array.isArray(product.specs?.variants) ? product.specs.variants : [];
  const activeVariant = variants.length > 0 ? variants[selectedVariantIdx] || variants[0] : null;
  const effectiveTitle = activeVariant ? `${title} (${activeVariant.label})` : title;
  const price = activeVariant ? Number(activeVariant.price) || 0 : Number(product.price) || 0;
  const originalPrice = activeVariant
    ? activeVariant.originalPrice
      ? Number(activeVariant.originalPrice)
      : null
    : product.originalPrice
    ? Number(product.originalPrice)
    : null;
  const discount =
    originalPrice && originalPrice > price
      ? Math.round(((originalPrice - price) / originalPrice) * 100)
      : !activeVariant && product.discount
      ? product.discount
      : null;

  const gallery =
    activeVariant && Array.isArray(activeVariant.images) && activeVariant.images.length > 0
      ? activeVariant.images
      : Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : Array.isArray(product.gallery) && product.gallery.length > 0
      ? product.gallery
      : [product.image || 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1200&q=80'];

  const handleWhatsAppOrder = () => {
    const msg = `*🛒 DIRECT INQUIRY - TECHLA*%0A-------------------------------------%0A` +
      `*Product:* ${encodeURIComponent(effectiveTitle)}%0A` +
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
        id: activeVariant ? `${product.id}__${activeVariant.label}` : product.id,
        productId: product.id,
        variantLabel: activeVariant ? activeVariant.label : null,
        title: effectiveTitle,
        price: price,
        image: gallery[0] || product.image,
        quantity: safeQty,
        qty: safeQty,
      },
      false
    );
    handleClose();
  };

  // Place Order / Buy Now (Bypasses Cart, opens Direct Checkout immediately)
  const handleDirectBuyNow = () => {
    setIsDirectCheckoutOpen(true);
  };

  const handleGalleryTouchStart = (e) => {
    galleryTouchStartX.current = e.touches[0].clientX;
  };

  const handleGalleryTouchEnd = (e) => {
    if (galleryTouchStartX.current === null || gallery.length <= 1) return;
    const diff = galleryTouchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 35) {
      if (diff > 0) {
        setSelectedImg((prev) => (prev < gallery.length - 1 ? prev + 1 : 0));
      } else {
        setSelectedImg((prev) => (prev > 0 ? prev - 1 : gallery.length - 1));
      }
    }
    galleryTouchStartX.current = null;
  };

  const modalContent = (
    <>
      {/* Full-Screen Dedicated Product Page View (Zero wasted side space on Desktop & Mobile!) */}
      <div
        className="fixed inset-0 w-full h-full bg-slate-50 dark:bg-[#050813] text-slate-900 dark:text-white flex flex-col overflow-hidden animate-in fade-in duration-150"
        style={{ zIndex: 9999 }}
      >
        {/* Sticky Full-Width Top Navigation Bar */}
        <div className="w-full bg-white/95 dark:bg-[#071126]/95 backdrop-blur-md border-b border-slate-200 dark:border-white/10 shrink-0 shadow-sm">
          <div className="w-full px-4 sm:px-6 lg:px-10 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={handleClose}
                className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-techla-600 hover:text-white text-slate-700 dark:text-slate-200 text-xs font-extrabold flex items-center gap-1.5 transition-all active:scale-95 shrink-0 cursor-pointer"
              >
                <i className="fa-solid fa-arrow-left text-xs" />
                <span>Back</span>
              </button>

              <div className="hidden sm:flex items-center gap-2 min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-techla-50 dark:bg-techla-500/20 text-techla-600 dark:text-cyan-400 truncate">
                  {category}
                </span>
                <span className="text-slate-300 dark:text-slate-600">/</span>
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 truncate max-w-[200px]">
                  {brand}
                </span>
              </div>
            </div>

            {/* Prominent Close Button */}
            <button
              type="button"
              onClick={handleClose}
              className="px-3.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-600 text-rose-600 dark:text-rose-400 hover:text-white border border-rose-500/20 text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 active:scale-95"
              aria-label="Close product details"
            >
              <i className="fa-solid fa-xmark text-sm" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Full-Screen Scrollable Content Area */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto overflow-x-hidden">
          <div className="w-full px-3 sm:px-6 lg:px-10 pt-3 sm:pt-7 pb-6 sm:pb-8 space-y-4 sm:space-y-6">
            {/* Main Full-Width Grid (Gallery | Buy & Options) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-start">

              {/* COLUMN 1: Product Gallery Left (Centered Full-Width Swipeable on Mobile) */}
              <div className="lg:col-span-5 lg:sticky lg:top-6 space-y-2.5 sm:space-y-3 w-full">
                {/* Main Image Showcase with Touch Swipe & Click-to-Zoom */}
                <div
                  onClick={() => setIsZoomOpen(true)}
                  onTouchStart={handleGalleryTouchStart}
                  onTouchEnd={handleGalleryTouchEnd}
                  className="relative w-full mx-auto h-[330px] sm:h-auto sm:aspect-square sm:max-h-[540px] rounded-2xl sm:rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 overflow-hidden flex items-center justify-center p-4 sm:p-6 cursor-zoom-in group shadow-sm select-none"
                  title="Click to view full screen"
                >
                  <span className={`absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider text-white shadow ${
                    product.inStock === false ? 'bg-rose-500' : 'bg-emerald-500'
                  }`}>
                    {product.inStock === false ? 'Sold Out' : 'In Stock'}
                  </span>

                  {gallery.length > 1 && (
                    <span className="sm:hidden absolute top-2.5 left-1/2 -translate-x-1/2 z-10 px-2.5 py-0.5 rounded-full bg-black/55 backdrop-blur-sm text-white text-[10px] font-bold">
                      {selectedImg + 1} / {gallery.length}
                    </span>
                  )}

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

                  {/* Active Variant Preview Badge */}
                  {activeVariant && (
                    <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-techla-600/90 backdrop-blur-sm text-white text-[10px] font-extrabold shadow flex items-center gap-1.5">
                      <i className="fa-solid fa-desktop text-[9px]" />
                      <span>{activeVariant.label}</span>
                    </div>
                  )}

                  {/* Visual Fullscreen Hint Overlay */}
                  <div className="absolute bottom-2.5 right-2.5 px-2 py-1 rounded-lg bg-black/60 backdrop-blur-sm text-white text-[10px] font-bold flex items-center gap-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
                    <i className="fa-solid fa-expand text-[10px]" />
                    <span>Touch / Click to Fullscreen</span>
                  </div>
                </div>

                {/* Mobile Swipe Dots + Desktop Thumbnails */}
                {gallery.length > 1 && (
                  <>
                    <div className="flex sm:hidden items-center justify-center gap-1.5 pt-1">
                      {gallery.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedImg(idx)}
                          aria-label={`Photo ${idx + 1}`}
                          className={`h-1.5 rounded-full transition-all ${
                            selectedImg === idx
                              ? 'w-5 bg-techla-600 dark:bg-cyan-400'
                              : 'w-1.5 bg-slate-300 dark:bg-slate-600'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="hidden sm:flex gap-2 overflow-x-auto pb-1 scrollbar-none justify-center">
                      {gallery.map((imgUrl, idx) => (
                        <button
                          key={idx}
                          onClick={() => setSelectedImg(idx)}
                          className={`w-16 h-16 rounded-xl overflow-hidden border-2 transition-all shrink-0 bg-white dark:bg-white/5 p-1 ${
                            selectedImg === idx
                              ? 'border-techla-500 scale-105 shadow-md ring-2 ring-techla-500/20'
                              : 'border-slate-200 dark:border-white/10 opacity-70 hover:opacity-100'
                          }`}
                        >
                          <img src={imgUrl} alt="thumbnail" className="w-full h-full object-contain rounded-lg" />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* COLUMN 2: Product Info, Options, Price & Purchase Buttons */}
              <div className="lg:col-span-7 space-y-5 bg-white dark:bg-[#071126] p-5 sm:p-7 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm">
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

                  {/* Selectable Product Options / Packages (PCs, Laptops, Phones, Appliances) */}
                {variants.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                        <i className="fa-solid fa-layer-group text-techla-500" />
                        <span>Select Option / Package:</span>
                      </span>
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        {variants.length} Options
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {variants.map((v, vIdx) => {
                        const isSelected = selectedVariantIdx === vIdx;
                        return (
                          <button
                            key={v.label || vIdx}
                            type="button"
                            onClick={() => {
                              setSelectedVariantIdx(vIdx);
                              setSelectedImg(0);
                            }}
                            className={`p-2.5 rounded-xl border text-left transition-all ${
                              isSelected
                                ? 'border-techla-600 dark:border-cyan-400 bg-techla-50 dark:bg-techla-500/20 ring-2 ring-techla-500/20 shadow-sm'
                                : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] hover:border-techla-400'
                            }`}
                          >
                            <span
                              className={`block text-[11px] font-extrabold leading-tight ${
                                isSelected ? 'text-techla-700 dark:text-cyan-300' : 'text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {v.label}
                            </span>
                            <span className="block font-tech text-[11px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                              LKR {Number(v.price).toLocaleString()}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Price & Koko 3x Installment Card (Tudo.lk Style) */}
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                      Verified Offer Rate
                    </span>
                    {originalPrice && originalPrice > price && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-black">
                        Save LKR {(originalPrice - price).toLocaleString()}
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <span className="font-tech text-2xl sm:text-3xl font-black text-techla-600 dark:text-cyan-400">
                      LKR {price.toLocaleString()}
                    </span>
                    {originalPrice && originalPrice > price && (
                      <span className="font-tech text-xs text-slate-400 line-through">
                        LKR {originalPrice.toLocaleString()}
                      </span>
                    )}
                  </div>

                  {/* Live Koko 3x Installment Calculation Banner (Only when Koko is Enabled in Admin) */}
                  {storeSettings.paymentOptions?.koko !== false && price > 0 && (
                    <div className="p-2 rounded-xl bg-violet-500/10 border border-violet-500/25 flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="px-1.5 py-0.5 rounded bg-violet-600 text-white text-[9px] font-black uppercase tracking-wider shrink-0">
                          KOKO
                        </span>
                        <span className="text-slate-700 dark:text-slate-200 font-semibold truncate">
                          or 3 × <strong className="font-tech text-violet-700 dark:text-violet-300">LKR {Math.round(price / 3).toLocaleString()}</strong>
                        </span>
                      </div>
                      <span className="text-[10px] font-bold text-violet-600 dark:text-violet-300 shrink-0">
                        0% Interest
                      </span>
                    </div>
                  )}

                  {/* Guaranteed Safe & Secure Checkout — Tudo.lk Style Clean Logo Tiles */}
                  <div className="pt-2 space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      <i className="fa-solid fa-shield-halved text-emerald-500 text-xs" />
                      <span>Guaranteed Safe &amp; Secure Checkout:</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Bank Logo Tiles (Shows Admin's Uploaded Bank Logo OR Official Color Emblem) */}
                      {storeSettings.paymentOptions?.bank !== false &&
                        (storeSettings.bankAccounts?.length > 0
                          ? storeSettings.bankAccounts
                          : storeSettings.bankName
                          ? [{ id: 'b1', bankName: storeSettings.bankName, bankLogoUrl: '' }]
                          : []
                        ).map((acc, idx) => {
                          const brand = getBankBrandMeta(acc.bankName);
                          const logoSrc = acc.bankLogoUrl || brand.defaultLogo;
                          return (
                            <div
                              key={acc.id || idx}
                              title={acc.bankName || 'Bank Transfer'}
                              className="h-10 px-2.5 rounded-lg bg-white border border-slate-200 dark:border-white/20 shadow-xs flex items-center justify-center overflow-hidden"
                            >
                              {logoSrc ? (
                                <img
                                  src={logoSrc}
                                  alt={acc.bankName || 'Bank Logo'}
                                  className="h-7 w-auto max-w-[82px] object-contain rounded"
                                />
                              ) : (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-black tracking-wide leading-none border ${brand.bg} ${brand.text} ${brand.border}`}
                                >
                                  {brand.short}
                                </span>
                              )}
                            </div>
                          );
                        })}

                      {/* KOKO Logo Tile */}
                      {storeSettings.paymentOptions?.koko !== false && (
                        <div
                          title="Koko Pay (3x 0% Interest)"
                          className="h-10 px-3 rounded-lg bg-white border border-slate-200 dark:border-white/20 shadow-xs flex items-center justify-center"
                        >
                          <span className="font-heading font-black text-xs tracking-tight text-violet-700">
                            KOKO
                          </span>
                        </div>
                      )}

                      {/* Pay with QR / LankaQR Official Logo Tile */}
                      {storeSettings.paymentOptions?.helapay !== false && (
                        <div
                          title="Pay with QR (LankaQR)"
                          className="h-10 px-2.5 rounded-lg bg-white border border-slate-200 dark:border-white/20 shadow-xs flex items-center justify-center overflow-hidden"
                        >
                          <img
                            src="/logos/lankaqr.png?v=2"
                            alt="LankaQR"
                            className="h-8 w-auto object-contain"
                          />
                        </div>
                      )}

                      {/* Cash on Delivery Tile */}
                      {storeSettings.paymentOptions?.cod !== false && (
                        <div
                          title="Cash on Delivery Available"
                          className="h-10 px-3 rounded-lg bg-white border border-slate-200 dark:border-white/20 shadow-xs flex items-center justify-center gap-1"
                        >
                          <i className="fa-solid fa-money-bill-wave text-emerald-600 text-xs" />
                          <span className="font-heading font-black text-[10px] text-emerald-700 uppercase">
                            COD
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Active Island-Wide Courier Partners Strip (Charges Shown/Hidden per Admin Setting) */}
                  {(() => {
                    const activeCouriers = (storeSettings.deliverySettings?.couriers || []).filter(
                      (c) => c && c.enabled !== false && c.name
                    );
                    if (activeCouriers.length === 0) return null;
                    const showFees = storeSettings.deliverySettings?.showDeliveryCharges !== false;
                    return (
                      <div className="pt-1.5 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <i className="fa-solid fa-box-open text-sky-500" />
                          <span>Island-Wide Courier:</span>
                        </span>
                        {activeCouriers.map((c, idx) => (
                          <span
                            key={c.id || idx}
                            className="px-2 py-0.5 rounded-md bg-sky-500/10 border border-sky-500/25 text-sky-700 dark:text-cyan-300 font-bold"
                          >
                            {c.name}
                            {showFees && Number(c.charge) > 0
                              ? ` • LKR ${Number(c.charge).toLocaleString()}`
                              : showFees && Number(c.charge) === 0
                              ? ' • Free'
                              : ''}
                          </span>
                        ))}
                      </div>
                    );
                  })()}

                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1.5 pt-0.5">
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
                    <span>{product.inStock === false ? 'Out of Stock' : 'Buy Now'}</span>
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

                  {/* OFFICIAL QUOTATION BUTTON (Full Width - WhatsApp button removed as requested) */}
                  <button
                    type="button"
                    onClick={() => setIsQuotationOpen(true)}
                    className="w-full py-3 px-4 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-cyan-400 border border-blue-500/30 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95"
                    title="Download Official PDF Quotation for Office / Loans"
                  >
                    <i className="fa-solid fa-file-invoice text-sm" />
                    <span>Get Official Quotation (PDF)</span>
                  </button>
                </div>
              </div>

            </div>

            {/* ==================== MOBILE TUDO.LK STYLE COLLAPSIBLE DROPDOWNS (< 640px) ==================== */}
            <div className="sm:hidden space-y-2.5">
              {/* 1. Product Information */}
              <div className="rounded-2xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleMobileSection('info')}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left"
                >
                  <span className="font-heading font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2.5">
                    <i className="fa-solid fa-microchip text-slate-500 dark:text-cyan-400 w-4 text-center" />
                    <span>Product Information</span>
                  </span>
                  <i
                    className={`fa-solid fa-chevron-down text-xs text-slate-400 transition-transform duration-200 ${
                      openMobileSection === 'info' ? 'rotate-180 text-techla-600' : ''
                    }`}
                  />
                </button>
                {openMobileSection === 'info' && (
                  <div className="px-4 pb-4 pt-1 border-t border-slate-100 dark:border-white/10 space-y-2 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-100 dark:border-white/5">
                      <span className="text-slate-500">Category</span>
                      <span className="font-bold text-slate-900 dark:text-white">{category}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100 dark:border-white/5">
                      <span className="text-slate-500">Brand</span>
                      <span className="font-bold text-slate-900 dark:text-white">{brand}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100 dark:border-white/5">
                      <span className="text-slate-500">Warranty</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 text-right">
                        {product.condition || 'Official Warranty Included'}
                      </span>
                    </div>
                    {product.specs?.processor && (
                      <div className="flex justify-between py-1 border-b border-slate-100 dark:border-white/5">
                        <span className="text-slate-500">Processor</span>
                        <span className="font-bold text-slate-900 dark:text-white text-right">{product.specs.processor}</span>
                      </div>
                    )}
                    {product.specs?.ram && (
                      <div className="flex justify-between py-1 border-b border-slate-100 dark:border-white/5">
                        <span className="text-slate-500">Memory (RAM)</span>
                        <span className="font-bold text-slate-900 dark:text-white">{product.specs.ram}</span>
                      </div>
                    )}
                    {product.specs?.storage && (
                      <div className="flex justify-between py-1 border-b border-slate-100 dark:border-white/5">
                        <span className="text-slate-500">Storage</span>
                        <span className="font-bold text-slate-900 dark:text-white text-right">{product.specs.storage}</span>
                      </div>
                    )}
                    {product.specs?.graphics && (
                      <div className="flex justify-between py-1 border-b border-slate-100 dark:border-white/5">
                        <span className="text-slate-500">Graphics</span>
                        <span className="font-bold text-slate-900 dark:text-white text-right">{product.specs.graphics}</span>
                      </div>
                    )}
                    {product.specs?.casing && (
                      <div className="flex justify-between py-1">
                        <span className="text-slate-500">Casing</span>
                        <span className="font-bold text-slate-900 dark:text-white text-right">{product.specs.casing}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 2. Product Description */}
              {product.description && (
                <div className="rounded-2xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleMobileSection('description')}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left"
                  >
                    <span className="font-heading font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2.5">
                      <i className="fa-regular fa-clipboard text-slate-500 dark:text-cyan-400 w-4 text-center" />
                      <span>Product Description</span>
                    </span>
                    <i
                      className={`fa-solid fa-chevron-down text-xs text-slate-400 transition-transform duration-200 ${
                        openMobileSection === 'description' ? 'rotate-180 text-techla-600' : ''
                      }`}
                    />
                  </button>
                  {openMobileSection === 'description' && (
                    <div className="px-4 pb-4 pt-2 border-t border-slate-100 dark:border-white/10">
                      <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                        {product.description}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* 3. Home Delivery */}
              <div className="rounded-2xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleMobileSection('delivery')}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left"
                >
                  <span className="font-heading font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2.5">
                    <i className="fa-solid fa-truck-fast text-slate-500 dark:text-emerald-400 w-4 text-center" />
                    <span>Home Delivery</span>
                  </span>
                  <i
                    className={`fa-solid fa-chevron-down text-xs text-slate-400 transition-transform duration-200 ${
                      openMobileSection === 'delivery' ? 'rotate-180 text-techla-600' : ''
                    }`}
                  />
                </button>
                {openMobileSection === 'delivery' && (
                  <div className="px-4 pb-4 pt-2.5 border-t border-slate-100 dark:border-white/10 space-y-3 text-xs">
                    <div className="flex items-start gap-2.5">
                      <i className="fa-solid fa-earth-asia text-techla-500 mt-0.5 w-4 text-center shrink-0" />
                      <div className="text-slate-600 dark:text-slate-300 leading-relaxed">
                        <strong className="text-slate-900 dark:text-white block">Island-wide Courier Delivery</strong>
                        Fast &amp; safe delivery within 1–3 working days across Sri Lanka (Bank Transfer / LankaQR / Koko).
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <i className="fa-solid fa-hand-holding-dollar text-amber-500 mt-0.5 w-4 text-center shrink-0" />
                      <div className="text-slate-600 dark:text-slate-300 leading-relaxed">
                        <strong className="text-slate-900 dark:text-white block">Cash on Delivery (COD)</strong>
                        {storeSettings.codAvailableArea}
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <i className="fa-solid fa-headset text-blue-500 mt-0.5 w-4 text-center shrink-0" />
                      <div className="text-slate-600 dark:text-slate-300 leading-relaxed">
                        <strong className="text-slate-900 dark:text-white block">Hotline &amp; Warranty Support</strong>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          {parsePhoneNumbers(storeSettings.hotlinePhone).map((num, idx, arr) => (
                            <React.Fragment key={idx}>
                              <a
                                href={toTelHref(num)}
                                className="font-bold text-techla-600 dark:text-cyan-400 hover:underline"
                              >
                                {num}
                              </a>
                              {idx < arr.length - 1 && (
                                <span className="text-slate-400 text-xs">/</span>
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 4. Payment & Installment Plans */}
              <div className="rounded-2xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleMobileSection('payment')}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left"
                >
                  <span className="font-heading font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2.5">
                    <i className="fa-regular fa-credit-card text-slate-500 dark:text-violet-400 w-4 text-center" />
                    <span>Payment &amp; Installment Plans</span>
                  </span>
                  <i
                    className={`fa-solid fa-chevron-down text-xs text-slate-400 transition-transform duration-200 ${
                      openMobileSection === 'payment' ? 'rotate-180 text-techla-600' : ''
                    }`}
                  />
                </button>
                {openMobileSection === 'payment' && (
                  <div className="px-4 pb-4 pt-2.5 border-t border-slate-100 dark:border-white/10 space-y-2.5 text-xs">
                    {storeSettings.kokoEnabled && (
                      <div className="p-3 rounded-xl bg-violet-50 dark:bg-violet-500/10 border border-violet-200/80 dark:border-violet-500/25 flex items-center gap-2.5">
                        <span className="px-1.5 py-1 rounded bg-violet-600 text-white text-[9px] font-black shrink-0">KOKO</span>
                        <div>
                          <strong className="text-slate-900 dark:text-white block">Koko Pay (3 Monthly Installments)</strong>
                          <span className="text-violet-700 dark:text-violet-300 font-bold">
                            3 × LKR {Math.round(price / 3).toLocaleString()} (0% Interest)
                          </span>
                        </div>
                      </div>
                    )}
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 flex items-center gap-2.5">
                      <i className="fa-solid fa-building-columns text-techla-500 text-sm w-5 text-center shrink-0" />
                      <div>
                        <strong className="text-slate-900 dark:text-white block">Bank Transfer / QR</strong>
                        <span className="text-slate-500 dark:text-slate-400">{storeSettings.bankName}</span>
                      </div>
                    </div>
                    {storeSettings.helaPayEnabled && (
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 flex items-center gap-2.5">
                        <i className="fa-solid fa-qrcode text-amber-500 text-sm w-5 text-center shrink-0" />
                        <div>
                          <strong className="text-slate-900 dark:text-white block">Pay with QR (LankaQR)</strong>
                          <span className="text-slate-500 dark:text-slate-400">Scan with any Sri Lankan Bank App</span>
                        </div>
                      </div>
                    )}
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 flex items-center gap-2.5">
                      <i className="fa-solid fa-money-bill-wave text-emerald-500 text-sm w-5 text-center shrink-0" />
                      <div>
                        <strong className="text-slate-900 dark:text-white block">Cash on Delivery</strong>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Cash on Delivery Available</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 5. Reviews */}
              <div className="rounded-2xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleMobileSection('reviews')}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left"
                >
                  <span className="font-heading font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2.5">
                    <i className="fa-regular fa-star text-amber-500 w-4 text-center" />
                    <span>Reviews ({reviewsData.totalCount})</span>
                  </span>
                  <i
                    className={`fa-solid fa-chevron-down text-xs text-slate-400 transition-transform duration-200 ${
                      openMobileSection === 'reviews' ? 'rotate-180 text-techla-600' : ''
                    }`}
                  />
                </button>
                {openMobileSection === 'reviews' && (
                  <div className="px-4 pb-4 pt-2.5 border-t border-slate-100 dark:border-white/10 space-y-3 text-xs">
                    {loadingReviews ? (
                      <p className="text-slate-400">Loading verified reviews...</p>
                    ) : reviewsData.reviews.length === 0 ? (
                      <div className="space-y-1.5 text-slate-500 dark:text-slate-400">
                        <p>No verified customer reviews yet for this product.</p>
                        <Link
                          to="/track-order"
                          onClick={onClose}
                          className="inline-flex items-center gap-1 font-bold text-techla-600 dark:text-cyan-400"
                        >
                          <span>Bought this? Leave verified feedback</span>
                          <i className="fa-solid fa-arrow-right text-[10px]" />
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {reviewsData.reviews.map((rev) => (
                          <div
                            key={rev.id}
                            className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-extrabold text-slate-900 dark:text-white">
                                {rev.customerName}
                              </span>
                              <span className="text-amber-400 text-[11px]">
                                {'★'.repeat(Number(rev.rating || 5))}
                              </span>
                            </div>
                            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{rev.comment}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* WIDE 50/50 ROW (DESKTOP & TABLET): Payment Options + Delivery & Warranty Details */}
            <div className="hidden sm:grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-6">
              {/* 1. Payment Options Upfront Card */}
              <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
                  <h4 className="font-heading text-sm sm:text-base font-black uppercase tracking-wide text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-techla-500/15 text-techla-600 dark:text-cyan-400 flex items-center justify-center">
                      <i className="fa-solid fa-credit-card text-sm" />
                    </span>
                    <span>Available Payment Options</span>
                  </h4>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] sm:text-xs font-extrabold">
                    100% Secure
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-techla-500/15 text-techla-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
                      <i className="fa-solid fa-building-columns text-base" />
                    </div>
                    <div className="min-w-0">
                      <span className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white block">
                        Bank Transfer / QR
                      </span>
                      <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 block truncate">
                        {storeSettings.bankName}
                      </span>
                    </div>
                  </div>

                  {storeSettings.helaPayEnabled && (
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                        <i className="fa-solid fa-qrcode text-base" />
                      </div>
                      <div className="min-w-0">
                        <span className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white block">
                          Pay with QR (LankaQR)
                        </span>
                        <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 block">
                          Scan with Any SL Bank App
                        </span>
                      </div>
                    </div>
                  )}

                  {storeSettings.kokoEnabled && (
                    <div className="p-3.5 rounded-2xl bg-violet-50/70 dark:bg-violet-500/10 border border-violet-200/80 dark:border-violet-500/25 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-violet-600 text-white font-black text-[10px] flex items-center justify-center shrink-0 tracking-wider">
                        KOKO
                      </div>
                      <div className="min-w-0">
                        <span className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white block">
                          Koko Pay (3x 0%)
                        </span>
                        <span className="text-xs font-tech font-bold text-violet-700 dark:text-violet-300 block">
                          3 × LKR {Math.round(price / 3).toLocaleString()}/mo
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <i className="fa-solid fa-money-bill-wave text-base" />
                    </div>
                    <div className="min-w-0">
                      <span className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white block">
                        Cash on Delivery
                      </span>
                      <span className="text-[11px] sm:text-xs text-emerald-600 dark:text-emerald-400 font-bold block">
                        Cash on Delivery Available
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. Delivery & Warranty Details Upfront Card */}
              <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 pb-3">
                  <h4 className="font-heading text-sm sm:text-base font-black uppercase tracking-wide text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                      <i className="fa-solid fa-truck-fast text-sm" />
                    </span>
                    <span>Delivery &amp; Warranty Details</span>
                  </h4>
                  <span className="px-2.5 py-1 rounded-full bg-techla-500/15 text-techla-600 dark:text-cyan-400 text-[10px] sm:text-xs font-extrabold">
                    Island-wide
                  </span>
                </div>

                <div className="space-y-3 text-xs sm:text-sm">
                  <div className="flex items-start gap-3">
                    <span className="w-8 h-8 rounded-xl bg-techla-500/10 text-techla-600 dark:text-cyan-400 flex items-center justify-center shrink-0 mt-0.5">
                      <i className="fa-solid fa-earth-asia text-sm" />
                    </span>
                    <div className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      <strong className="text-slate-900 dark:text-white block">Island-wide Courier Delivery</strong>
                      Fast &amp; safe delivery within 1–3 working days across Sri Lanka (Bank Transfer / LankaQR / Koko).
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                      <i className="fa-solid fa-hand-holding-dollar text-sm" />
                    </span>
                    <div className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      <strong className="text-slate-900 dark:text-white block">Cash on Delivery (COD)</strong>
                      {storeSettings.codAvailableArea}
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                      <i className="fa-solid fa-headset text-sm" />
                    </span>
                    <div className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      <strong className="text-slate-900 dark:text-white block">Sales &amp; Warranty Support Hotline</strong>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {parsePhoneNumbers(storeSettings.hotlinePhone).map((num, idx, arr) => (
                          <React.Fragment key={idx}>
                            <a
                              href={toTelHref(num)}
                              className="font-extrabold text-techla-600 dark:text-cyan-400 hover:underline"
                            >
                              {num}
                            </a>
                            {idx < arr.length - 1 && (
                              <span className="text-slate-400 text-xs">/</span>
                            )}
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Full-Width Details Cards Container (Desktop & Tablet — Mobile uses Tudo.lk Dropdowns above!) */}
            <div className="hidden sm:block bg-white dark:bg-[#071126] rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm p-5 sm:p-7 lg:p-8 space-y-6">

            {/* Structured Hardware Specifications Chips (When Present) */}
            {product.specs && (product.specs.processor || product.specs.ram || product.specs.storage || product.specs.graphics) && (
              <div>
                <h4 className="font-heading font-black text-base sm:text-lg text-slate-900 dark:text-white mb-3.5 flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-techla-500/15 text-techla-600 dark:text-cyan-400 flex items-center justify-center">
                    <i className="fa-solid fa-microchip text-sm" />
                  </span>
                  <span>Hardware Configuration</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs sm:text-sm">
                  {product.specs.processor && (
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">Processor</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">{product.specs.processor}</span>
                    </div>
                  )}
                  {product.specs.ram && (
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">Memory (RAM)</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">{product.specs.ram}</span>
                    </div>
                  )}
                  {product.specs.storage && (
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">Storage</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">{product.specs.storage}</span>
                    </div>
                  )}
                  {product.specs.graphics && (
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">Graphics</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">{product.specs.graphics}</span>
                    </div>
                  )}
                  {product.specs.casing && (
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 sm:col-span-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">Casing / Brand Options</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">{product.specs.casing}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Description / Overview Section (Larger, Clean & Comfortable to Read) */}
            {product.description && (
              <div className="border-t border-slate-200 dark:border-white/10 pt-6">
                <h4 className="font-heading font-black text-base sm:text-lg text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-600 dark:text-cyan-400 flex items-center justify-center">
                    <i className="fa-solid fa-align-left text-sm" />
                  </span>
                  <span>Product Description &amp; Key Specifications</span>
                </h4>
                <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-7 sm:leading-8 whitespace-pre-line">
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

            {/* RECOMMENDED PRODUCTS SECTION (Amazon / Tudo.lk Style) */}
            {recommendedProducts.length > 0 && (
              <div className="bg-white dark:bg-[#071126] rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/10 shadow-sm p-5 sm:p-7 lg:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-white/10 pb-3.5">
                  <div>
                    <h4 className="font-heading font-black text-base sm:text-xl text-slate-900 dark:text-white flex items-center gap-2">
                      <span className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                        <i className="fa-solid fa-sparkles text-sm" />
                      </span>
                      <span>Recommended Products For You</span>
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                      Similar models &amp; popular companions you may also like
                    </p>
                  </div>
                  <span className="text-xs font-bold text-techla-600 dark:text-cyan-400">
                    Click any item to view details
                  </span>
                </div>

                {/* Mobile Horizontal Swipe Strip (Tudo.lk Style) + Desktop 4-Col Grid */}
                <div className="flex sm:grid sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 overflow-x-auto sm:overflow-visible pb-2 sm:pb-0 snap-x snap-mandatory scrollbar-none -mx-1 px-1 sm:mx-0 sm:px-0">
                  {recommendedProducts.map((rec) => {
                    const recPrice = Number(rec.price) || 0;
                    const recOrig = rec.originalPrice ? Number(rec.originalPrice) : null;
                    const recDisc =
                      rec.discount ||
                      (recOrig && recOrig > recPrice
                        ? Math.round(((recOrig - recPrice) / recOrig) * 100)
                        : null);

                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => handleSelectRecommended(rec)}
                        className="group text-left w-[172px] sm:w-auto shrink-0 snap-start rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 hover:border-techla-500/70 hover:shadow-lg p-3 sm:p-4 transition-all flex flex-col justify-between cursor-pointer active:scale-[0.98]"
                      >
                        <div>
                          <div className="relative aspect-square rounded-xl bg-white dark:bg-[#050b18] border border-slate-200/70 dark:border-white/5 overflow-hidden flex items-center justify-center p-2.5 mb-3">
                            {recDisc && (
                              <span className="absolute top-2 left-2 z-10 px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black uppercase shadow">
                                {recDisc}% OFF
                              </span>
                            )}
                            {rec.image ? (
                              <img
                                src={rec.image}
                                alt={rec.title}
                                loading="lazy"
                                className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : (
                              <i className="fa-solid fa-box text-2xl text-slate-300" />
                            )}
                          </div>

                          <span className="text-[10px] font-bold uppercase tracking-wider text-techla-600 dark:text-cyan-400 block truncate">
                            {rec.category}
                          </span>
                          <h5 className="font-heading text-xs sm:text-sm font-bold text-slate-900 dark:text-white group-hover:text-techla-600 dark:group-hover:text-cyan-400 line-clamp-2 mt-0.5 leading-snug">
                            {rec.title}
                          </h5>
                        </div>

                        <div className="pt-2.5 mt-2.5 border-t border-slate-200/70 dark:border-white/10 flex items-end justify-between gap-2">
                          <div>
                            {recOrig && recOrig > recPrice && (
                              <span className="text-[10px] text-slate-400 line-through block font-tech leading-none">
                                LKR {recOrig.toLocaleString()}
                              </span>
                            )}
                            <span className="font-tech text-xs sm:text-base font-black text-slate-900 dark:text-white">
                              LKR {recPrice.toLocaleString()}
                            </span>
                          </div>
                          <span className="w-7 h-7 rounded-lg bg-techla-600/10 group-hover:bg-techla-600 text-techla-600 dark:text-cyan-400 group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                            <i className="fa-solid fa-arrow-right text-[10px]" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Direct Buy Now Checkout Modal (Bypasses Cart Drawer) */}
      <GuestCheckoutModal
        isOpen={isDirectCheckoutOpen}
        onNavigateAway={() => {
          pushedHistoryRef.current = false;
          setIsDirectCheckoutOpen(false);
          onClose();
        }}
        directItem={{
          id: product.id,
          productId: product.id,
          variantLabel: activeVariant ? activeVariant.label : null,
          title: effectiveTitle,
          price: price,
          quantity: safeQty,
          qty: safeQty,
        }}
        onClose={() => {
          setIsDirectCheckoutOpen(false);
          handleClose();
        }}
      />

      {/* Official Quotation Modal for Single Item */}
      <QuotationModal
        isOpen={isQuotationOpen}
        onClose={() => setIsQuotationOpen(false)}
        items={[
          {
            title: effectiveTitle,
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
