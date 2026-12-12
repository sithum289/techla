import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  getCachedBanners,
  fetchBannersCached,
  fetchSettingsCached,
} from '../utils/storeCache';

const FALLBACK_DEMO_BANNERS = {
  banners: [
    {
      id: 'demo-festive-sale',
      title: 'Seasonal Mega Sale — Up to 30% OFF',
      image: '/banners/demo-festive-sale-desktop.jpg',
      mobileImage: '/banners/demo-festive-sale.jpg',
      linkUrl: '/catalog',
      active: true,
      order: 1,
    },
    {
      id: 'demo-smart-devices',
      title: 'Next-Gen Smart Devices — Official Barcode Warranty',
      image: '/banners/demo-smart-devices-desktop.jpg',
      mobileImage: '/banners/demo-smart-devices.jpg',
      linkUrl: '/catalog/smart-devices',
      active: true,
      order: 2,
    },
    {
      id: 'demo-home-appliances',
      title: 'Upgrade Your Home — Inverter Appliances & Smart TVs',
      image: '/banners/demo-home-appliances-desktop.jpg',
      mobileImage: '/banners/demo-home-appliances.jpg',
      linkUrl: '/catalog/home-appliances',
      active: true,
      order: 3,
    },
  ],
  showDefaultSlide: true,
};

export default function ShopHero() {
  const navigate = useNavigate();
  const initialBannerData = getCachedBanners();

  const [bannerConfig, setBannerConfig] = useState(
    initialBannerData && typeof initialBannerData === 'object'
      ? initialBannerData
      : FALLBACK_DEMO_BANNERS
  );
  const [whatsappNum, setWhatsappNum] = useState('94756404100');
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef(null);

  useEffect(() => {
    let active = true;
    fetchBannersCached()
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data)) {
          setBannerConfig({ banners: data, showDefaultSlide: false });
        } else if (typeof data === 'object') {
          setBannerConfig({
            banners: Array.isArray(data.banners) ? data.banners : [],
            showDefaultSlide: Boolean(data.showDefaultSlide),
          });
        }
      })
      .catch(() => {});

    fetchSettingsCached()
      .then((data) => {
        if (active && data?.whatsappNumber) {
          setWhatsappNum(data.whatsappNumber.replace(/[^0-9]/g, ''));
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const requestQuoteWhatsApp = () => {
    const msg = `Hello TECHLA! 🚀%0AI would like to inquire about products, electronics or home appliances availability:`;
    window.open(`https://wa.me/${whatsappNum}?text=${msg}`, '_blank');
  };

  // Build active slides array (Singer.lk style seasonal banners + optional default Techla hero)
  const activeCustomBanners = (bannerConfig.banners || []).filter(
    (b) => b && b.active !== false && b.image
  );

  const slides = [
    ...activeCustomBanners.map((b) => ({ type: 'custom', ...b })),
    ...(activeCustomBanners.length === 0 || bannerConfig.showDefaultSlide
      ? [{ type: 'default', id: 'default-techla-hero' }]
      : []),
  ];

  const totalSlides = slides.length;

  // Keep slide index safe if Admin removes banners
  useEffect(() => {
    if (currentSlide >= totalSlides) {
      setCurrentSlide(0);
    }
  }, [totalSlides, currentSlide]);

  // Auto-play slider every 4.5 seconds when 2+ slides exist (pauses on hover)
  useEffect(() => {
    if (totalSlides <= 1 || isPaused) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % totalSlides);
    }, 4500);
    return () => clearInterval(timer);
  }, [totalSlides, isPaused]);

  const goPrev = () => {
    setCurrentSlide((prev) => (prev - 1 + totalSlides) % totalSlides);
  };

  const goNext = () => {
    setCurrentSlide((prev) => (prev + 1) % totalSlides);
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null || totalSlides <= 1) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
  };

  const handleBannerClick = (slide) => {
    if (!slide.linkUrl) return;
    const url = slide.linkUrl.trim();
    if (!url) return;
    if (url.startsWith('http://') || url.startsWith('https://')) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else if (url.startsWith('#')) {
      const target = document.getElementById(url.slice(1));
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate(url);
    }
  };

  // Classic TECHLA Default Hero Slide
  const renderDefaultHero = (compactForSlider = false) => (
    <div
      className={`w-full h-full relative overflow-hidden bg-gradient-to-br from-slate-950 via-[#07132e] to-blue-950 border-b border-techla-500/25 ${
        compactForSlider
          ? 'py-4 sm:py-8 lg:py-10 px-9 sm:px-12 lg:px-16'
          : 'py-8 sm:py-14 lg:py-16 px-4 sm:px-8 lg:px-16'
      } text-white shadow-2xl flex items-center`}
    >
      {/* Ambient Glowing Blobs */}
      <div className="absolute top-0 right-10 w-[500px] h-[500px] bg-techla-500/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 left-10 w-[450px] h-[450px] bg-cyanGlow/15 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[radial-gradient(#0072ff_1px,transparent_1px)] [background-size:24px_24px] opacity-10 pointer-events-none" />

      <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-10 items-center relative z-10">
        {/* Left Hero Details */}
        <div className={`lg:col-span-7 ${compactForSlider ? 'space-y-2.5 sm:space-y-4 lg:space-y-5' : 'space-y-3.5 sm:space-y-6'}`}>
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-[9px] sm:text-xs font-bold tracking-widest uppercase backdrop-blur-md">
            <i className="fa-solid fa-store text-[10px] sm:text-xs" /> Authorized Retail & Sourcing Partner • Sri Lanka
          </div>

          <h1 className={`font-heading ${compactForSlider ? 'text-lg sm:text-3xl md:text-4xl lg:text-5xl' : 'text-2xl sm:text-5xl lg:text-6xl'} font-black leading-tight tracking-tight`}>
            ELECTRONICS, HOME APPLIANCES &{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-techla-400 via-cyan-400 to-blue-300">
              IT HARDWARE SOURCING
            </span>
          </h1>

          <p className={`text-slate-300 text-xs sm:text-sm lg:text-base max-w-2xl leading-relaxed ${compactForSlider ? 'hidden md:block' : ''}`}>
            From Refrigerators, Washing Machines & Smart 4K TVs to Mobile Phones, Laptops and Custom PC & CCTV Systems. TECHLA connects you directly with authorized agent distributors at verified wholesale & retail prices with official barcode warranty.
          </p>

          {/* Department Highlights */}
          <div className={`${compactForSlider ? 'hidden sm:grid' : 'grid'} grid-cols-3 gap-2 sm:gap-3 pt-1 text-xs`}>
            <div className="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 hover:border-cyan-400/40 transition-colors text-center sm:text-left">
              <i className="fa-solid fa-couch text-cyan-400 text-base sm:text-lg" />
              <div>
                <h5 className="font-bold text-white text-[11px] sm:text-xs">Appliances</h5>
                <span className="text-[9px] sm:text-[10px] text-slate-400 hidden sm:block">Fridges, Washers, ACs</span>
              </div>
            </div>

            <div className="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 hover:border-cyan-400/40 transition-colors text-center sm:text-left">
              <i className="fa-solid fa-mobile-screen text-emerald-400 text-base sm:text-lg" />
              <div>
                <h5 className="font-bold text-white text-[11px] sm:text-xs">Phones & PC</h5>
                <span className="text-[9px] sm:text-[10px] text-slate-400 hidden sm:block">Apple, Samsung, ASUS</span>
              </div>
            </div>

            <div className="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 hover:border-cyan-400/40 transition-colors text-center sm:text-left">
              <i className="fa-solid fa-shield-check text-amber-400 text-base sm:text-lg" />
              <div>
                <h5 className="font-bold text-white text-[11px] sm:text-xs">Genuine</h5>
                <span className="text-[9px] sm:text-[10px] text-slate-400 hidden sm:block">Official Warranty</span>
              </div>
            </div>
          </div>

          {/* CTA Buttons */}
          <div className="flex flex-row items-center gap-2 sm:gap-4 pt-0.5 sm:pt-1">
            <Link
              to="/catalog"
              className={`flex-1 sm:flex-initial text-center justify-center px-3 sm:px-7 ${compactForSlider ? 'py-2 sm:py-3' : 'py-3 sm:py-4'} rounded-xl bg-gradient-to-r from-techla-500 to-cyan-500 hover:from-techla-600 hover:to-cyan-600 text-white font-bold text-[10px] sm:text-xs uppercase tracking-wider shadow-lg shadow-techla-500/30 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap transition-all transform active:scale-95`}
            >
              <i className="fa-solid fa-boxes-stacked text-xs" />
              <span>Store Catalog</span>
            </Link>

            <button
              onClick={requestQuoteWhatsApp}
              className={`flex-1 sm:flex-initial text-center justify-center px-3 sm:px-7 ${compactForSlider ? 'py-2 sm:py-3' : 'py-3 sm:py-4'} rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-[10px] sm:text-xs uppercase tracking-wider shadow-lg shadow-emerald-500/30 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap transition-all active:scale-95`}
            >
              <i className="fa-brands fa-whatsapp text-sm" />
              <span>WhatsApp Price</span>
            </button>
          </div>
        </div>

        {/* Right Sourcing Concierge Box */}
        <div className="hidden lg:block lg:col-span-5 bg-white/5 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl relative">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5 uppercase tracking-wider">
              <i className="fa-solid fa-bolt" /> Sourcing Concierge
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              Island-wide Delivery
            </span>
          </div>

          <h3 className="font-heading text-lg sm:text-xl font-bold text-white mb-2">
            Can't find a specific model or appliance?
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed mb-4">
            Send us any Phone, Laptop, Refrigerator, TV, Air Conditioner or Computer Part model number. We will source it directly from authorized agent importers with official barcode warranty.
          </p>

          <div className="space-y-2 text-xs text-slate-300 mb-6">
            <div className="flex items-center gap-2">
              <i className="fa-solid fa-circle-check text-cyan-400 text-[10px]" />
              <span>Refrigerators, Inverter ACs, Washing Machines & Smart TVs</span>
            </div>
            <div className="flex items-center gap-2">
              <i className="fa-solid fa-circle-check text-cyan-400 text-[10px]" />
              <span>Smartphones, Laptops, Gadgets & Accessories</span>
            </div>
            <div className="flex items-center gap-2">
              <i className="fa-solid fa-circle-check text-cyan-400 text-[10px]" />
              <span>CCTV Surveillance Packages & Custom High-End PC Rigs</span>
            </div>
            <div className="flex items-center gap-2">
              <i className="fa-solid fa-circle-check text-cyan-400 text-[10px]" />
              <span>Official Agent Serial Barcode Warranty Card</span>
            </div>
          </div>

          <a
            href="#custom-order"
            className="w-full py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
          >
            <i className="fa-solid fa-magnifying-glass-dollar" />
            <span>Inquire Specific Model</span>
          </a>
        </div>
      </div>
    </div>
  );

  // If ONLY the default Techla Hero exists, render it directly without carousel chrome
  if (totalSlides === 1 && slides[0].type === 'default') {
    return (
      <section className="pt-0 pb-2 sm:pb-4 relative overflow-hidden bg-slate-900 dark:bg-[#050813] transition-colors">
        {renderDefaultHero()}
      </section>
    );
  }

  // Singer.lk Style Full-Width Dynamic Seasonal Banner Carousel
  return (
    <section
      className="pt-0 pb-2 sm:pb-4 relative overflow-hidden bg-slate-100 dark:bg-[#050813] transition-colors select-none"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="relative w-full overflow-hidden group">
        {/* Smooth Sliding Track */}
        <div
          className="flex transition-transform duration-700 ease-in-out"
          style={{ transform: `translateX(-${currentSlide * 100}%)` }}
        >
          {slides.map((slide) => (
            <div key={slide.id} className="w-full shrink-0">
              {slide.type === 'default' ? (
                <div className="w-full aspect-[16/9] sm:aspect-[16/5] max-h-[600px] overflow-hidden">
                  {renderDefaultHero(true)}
                </div>
              ) : (
                <div
                  onClick={() => handleBannerClick(slide)}
                  className={`relative w-full aspect-[16/9] sm:aspect-[16/5] max-h-[600px] bg-slate-950 overflow-hidden flex items-center justify-center ${
                    slide.linkUrl ? 'cursor-pointer' : ''
                  }`}
                >
                  {/* Desktop Widescreen Full-Bleed Image (1920x600 / 16:5 Singer.lk Style) */}
                  <img
                    src={slide.image}
                    alt={slide.title || 'TECHLA Promotional Banner'}
                    className="hidden sm:block w-full h-full object-cover object-center"
                  />

                  {/* Mobile View (< 640px): Dedicated 16:9 Mobile Banner if uploaded, else safe full-width fit with zero text clipping */}
                  {slide.mobileImage ? (
                    <img
                      src={slide.mobileImage}
                      alt={slide.title || 'TECHLA Promotional Banner'}
                      className="block sm:hidden w-full h-full object-cover object-center"
                    />
                  ) : (
                    <>
                      <img
                        src={slide.image}
                        alt=""
                        aria-hidden="true"
                        className="block sm:hidden absolute inset-0 w-full h-full object-cover scale-110 blur-xl opacity-70 pointer-events-none select-none"
                      />
                      <img
                        src={slide.image}
                        alt={slide.title || 'TECHLA Promotional Banner'}
                        className="relative z-10 block sm:hidden w-full h-full object-contain object-center"
                      />
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Left & Right Navigation Arrows (Visible when 2+ slides exist) */}
        {totalSlides > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous banner"
              className="absolute left-1.5 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-7 h-7 sm:w-11 sm:h-11 rounded-full bg-black/45 hover:bg-black/80 text-white backdrop-blur-md border border-white/25 flex items-center justify-center shadow-lg transition-all opacity-75 hover:opacity-100 active:scale-90"
            >
              <i className="fa-solid fa-chevron-left text-[10px] sm:text-sm" />
            </button>

            <button
              type="button"
              onClick={goNext}
              aria-label="Next banner"
              className="absolute right-1.5 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-7 h-7 sm:w-11 sm:h-11 rounded-full bg-black/45 hover:bg-black/80 text-white backdrop-blur-md border border-white/25 flex items-center justify-center shadow-lg transition-all opacity-75 hover:opacity-100 active:scale-90"
            >
              <i className="fa-solid fa-chevron-right text-[10px] sm:text-sm" />
            </button>

            {/* Singer.lk Style Bottom Pagination Dots */}
            <div className="absolute bottom-2 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-black/45 backdrop-blur-md border border-white/20">
              {slides.map((s, idx) => (
                <button
                  key={s.id || idx}
                  type="button"
                  onClick={() => setCurrentSlide(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                  className={`h-1.5 sm:h-2.5 rounded-full transition-all duration-300 ${
                    currentSlide === idx
                      ? 'w-5 sm:w-7 bg-white shadow-sm'
                      : 'w-1.5 sm:w-2.5 bg-white/45 hover:bg-white/75'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
