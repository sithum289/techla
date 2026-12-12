import React, { useState } from 'react';
import TechlaLogo from './TechlaLogo';
import { useTheme } from '../context/ThemeContext';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import { STORE_CATEGORIES, SENSE_CATEGORIES } from '../constants/categories';
import {
  getCachedCategories,
  fetchCategoriesCached,
  fetchSettingsCached,
} from '../utils/storeCache';
import { parsePhoneNumbers, toTelHref } from '../utils/phoneHelpers';

export default function Navbar({ onSearchChange, searchQuery, onSelectCategory }) {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [categories, setCategories] = useState(
    () => getCachedCategories() || SENSE_CATEGORIES
  );
  const [activeSenseCategory, setActiveSenseCategory] = useState(SENSE_CATEGORIES[0]?.id || 'laptops-accessories');
  const [expandedMobileCategory, setExpandedMobileCategory] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [hotline, setHotline] = useState('+94 75 640 4100');
  const [whatsappNum, setWhatsappNum] = useState('94756404100');
  const { theme, toggleTheme } = useTheme();
  const { totalCount, setIsCartOpen } = useCart();
  const { user, logout, isAdmin, setIsAuthModalOpen } = useAuth();

  React.useEffect(() => {
    fetchSettingsCached()
      .then((data) => {
        if (data && data.hotlinePhone) setHotline(data.hotlinePhone);
        if (data && data.whatsappNumber) setWhatsappNum(data.whatsappNumber.replace(/[^0-9]/g, ''));
      })
      .catch(() => {});

    // Fetch live categories from API (cached & deduplicated)
    fetchCategoriesCached()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setCategories(data);
          setActiveSenseCategory(data[0].id || data[0].slug);
        }
      })
      .catch(() => {});
  }, []);

  const handleCategoryClick = (catId) => {
    if (onSelectCategory) onSelectCategory(catId);
    setMegaMenuOpen(false);
    setMobileMenuOpen(false);
    const storeEl = document.getElementById('store');
    if (storeEl) storeEl.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSubItemClick = (subItemText) => {
    if (onSearchChange) onSearchChange(subItemText);
    setMegaMenuOpen(false);
    setMobileMenuOpen(false);
    const storeEl = document.getElementById('store');
    if (storeEl) storeEl.scrollIntoView({ behavior: 'smooth' });
  };

  const handleRequestItemClick = (e) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    navigate('/');
    setTimeout(() => {
      const el = document.getElementById('custom-order');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  return (
    <header className="fixed top-0 left-0 w-full z-50 transition-colors duration-300 bg-white dark:bg-[#071126] border-b border-slate-200 dark:border-white/10 shadow-md">
      
      {/* Top Notice Bar (Sense.lk style branch & delivery hotline info) */}
      <div className="bg-gradient-to-r from-techla-700 via-techla-600 to-blue-700 text-white text-[11px] font-semibold py-1.5 px-4 hidden sm:block">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <i className="fa-solid fa-truck-fast text-cyan-300" /> Island-wide Cash on Delivery
            </span>
            <span className="opacity-40">|</span>
            <span className="flex items-center gap-1.5">
              <i className="fa-solid fa-shield-halved text-cyan-300" /> Direct Authorized Agent Barcode Warranty
            </span>
            <span className="opacity-40">|</span>
            <span className="flex items-center gap-1.5 text-cyan-200">
              <i className="fa-solid fa-building-circle-check" /> Showroom Pickup Available
            </span>
          </div>
          <div className="flex items-center gap-3 flex-wrap justify-end">
            {isAdmin && (
              <Link
                to="/admin"
                className="bg-amber-400 text-slate-950 px-2 py-0.5 rounded text-[10px] font-black tracking-wider uppercase flex items-center gap-1 shadow animate-pulse shrink-0"
              >
                <i className="fa-solid fa-gauge" /> Admin Dashboard
              </Link>
            )}
            <div className="font-bold flex items-center gap-1.5 flex-wrap text-white">
              <a
                href={`https://wa.me/${whatsappNum}`}
                target="_blank"
                rel="noreferrer"
                className="hover:text-cyan-200 flex items-center gap-1.5"
                title="Chat on WhatsApp"
              >
                <i className="fa-brands fa-whatsapp text-emerald-300 text-sm" />
                <span>Sales &amp; Sourcing:</span>
              </a>
              {parsePhoneNumbers(hotline).map((num, idx, arr) => (
                <React.Fragment key={idx}>
                  <a href={toTelHref(num)} className="hover:text-cyan-200 whitespace-nowrap">
                    {num}
                  </a>
                  {idx < arr.length - 1 && <span className="opacity-50">/</span>}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-4 relative">
        
        {/* Left: Mobile Menu Trigger + Brand Logo */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-700 dark:text-white"
            aria-label="Toggle navigation menu"
          >
            <i className={`fa-solid ${mobileMenuOpen ? 'fa-xmark text-base' : 'fa-bars text-sm'}`} />
          </button>

          <Link to="/" className="flex items-center gap-2 sm:gap-3 group">
            <div className="relative w-9 h-9 sm:w-12 sm:h-12 flex items-center justify-center rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 group-hover:border-techla-500 transition-all p-1 shadow-sm">
              <TechlaLogo className="w-full h-full" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="font-heading font-black text-lg sm:text-2xl tracking-wider text-slate-900 dark:text-white">
                  TECH<span className="text-techla-600 dark:text-cyan-400">LA</span>
                </span>
              </div>
              <span className="hidden sm:inline-block text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-techla-50 dark:bg-techla-500/20 text-techla-700 dark:text-cyan-300 border border-techla-200 dark:border-techla-400/30">
                YOUR TECHNICAL PARTNER
              </span>
            </div>
          </Link>
        </div>

        {/* Sense.lk Style "Shop Categories" Mega Menu Trigger */}
        <div className="hidden lg:block relative">
          <button
            onClick={() => setMegaMenuOpen(!megaMenuOpen)}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white flex items-center gap-2.5 transition-all shadow-sm"
          >
            <i className="fa-solid fa-bars-staggered text-techla-600 dark:text-cyan-400" />
            <span>Categories</span>
            <i className={`fa-solid fa-chevron-down text-[10px] transition-transform ${megaMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Sense.lk EXACT 2-TIER MEGA MENU CONTAINER (Enlarged Fonts, Clearer Readability) */}
          {megaMenuOpen && (
            <div className="absolute top-12 left-0 w-[960px] bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl z-50 animate-in fade-in zoom-in-95 flex overflow-hidden">
              
              {/* Left Column: Vertical Category List (Bigger Fonts & Padding) */}
              <div className="w-72 border-r border-slate-100 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] p-2.5 space-y-1.5 shrink-0">
                <button
                  onClick={() => handleCategoryClick('all')}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white hover:bg-techla-600 hover:text-white flex items-center gap-3 transition-colors"
                >
                  <i className="fa-solid fa-layer-group text-techla-600 dark:text-cyan-400 w-5 text-center text-base" />
                  <span>All Store Products</span>
                </button>

                {categories.map((cat) => {
                  const catKey = cat.id || cat.slug;
                  const isSelected = activeSenseCategory === catKey;
                  return (
                    <button
                      key={catKey}
                      onMouseEnter={() => setActiveSenseCategory(catKey)}
                      onClick={() => handleCategoryClick(cat.name)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-between transition-all ${
                        isSelected
                          ? 'bg-techla-600 text-white shadow-md'
                          : 'text-slate-800 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-3 truncate">
                        <i className={`fa-solid ${cat.icon || 'fa-layer-group'} w-5 text-center text-sm ${isSelected ? 'text-white' : 'text-techla-500 dark:text-cyan-400'}`} />
                        <span className="truncate">{cat.name}</span>
                      </div>
                      <i className={`fa-solid fa-chevron-right text-[11px] ${isSelected ? 'text-white' : 'text-slate-400'}`} />
                    </button>
                  );
                })}
              </div>

              {/* Right Columns: Multi-Column Subcategories (Sense.lk Style - Larger Readable Text) */}
              <div className="flex-1 p-6 bg-white dark:bg-[#071126] overflow-y-auto max-h-[500px]">
                {(() => {
                  const currentCategory = categories.find((c) => (c.id === activeSenseCategory || c.slug === activeSenseCategory)) || categories[0];
                  if (!currentCategory) return null;
                  const columns = Array.isArray(currentCategory.columns) ? currentCategory.columns : [];
                  return (
                    <div>
                      <div className="flex items-center justify-between pb-3.5 mb-5 border-b border-slate-100 dark:border-white/5">
                        <div className="flex items-center gap-2.5">
                          <i className={`fa-solid ${currentCategory.icon || 'fa-layer-group'} text-techla-600 dark:text-cyan-400 text-lg`} />
                          <h4 className="font-heading font-black text-base text-slate-900 dark:text-white tracking-wide">
                            {currentCategory.name}
                          </h4>
                        </div>
                        <button
                          onClick={() => handleCategoryClick(currentCategory.name)}
                          className="text-xs sm:text-sm font-bold text-techla-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
                        >
                          <span>View All in {currentCategory.name}</span>
                          <i className="fa-solid fa-arrow-right text-xs" />
                        </button>
                      </div>

                      {/* 3-Column Subcategories Layout */}
                      <div className="grid grid-cols-3 gap-7">
                        {columns.map((col, idx) => (
                          <div key={idx} className="space-y-3">
                            <h5 className="font-heading font-black text-xs sm:text-sm text-techla-700 dark:text-cyan-300 uppercase tracking-wider pb-1.5 border-b-2 border-techla-500/40">
                              {col.title}
                            </h5>
                            <ul className="space-y-2">
                              {Array.isArray(col.items) && col.items.map((item, itemIdx) => (
                                <li key={itemIdx}>
                                  <button
                                    onClick={() => handleSubItemClick(item)}
                                    className="text-left text-xs sm:text-[13px] font-semibold text-slate-700 dark:text-slate-200 hover:text-techla-600 dark:hover:text-cyan-400 transition-colors w-full truncate leading-relaxed hover:translate-x-0.5 transform"
                                  >
                                    {item}
                                  </button>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </div>

        {/* Right Navigation Links & Actions */}
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          <nav className="hidden xl:flex items-center gap-5 text-xs font-bold uppercase tracking-wider">
            <Link
              to="/catalog"
              onClick={() => onSelectCategory && onSelectCategory('all', false)}
              className="text-slate-700 dark:text-slate-200 hover:text-techla-600 dark:hover:text-cyan-400 transition-colors"
            >
              Catalog
            </Link>
            <a
              href="#custom-order"
              onClick={handleRequestItemClick}
              className="text-techla-600 dark:text-cyan-400 hover:text-techla-700 dark:hover:text-cyan-300 flex items-center gap-1.5"
            >
              <i className="fa-solid fa-magnifying-glass-dollar text-xs" /> Request Item
            </a>
            <Link
              to="/it-solutions"
              className="text-slate-700 dark:text-slate-200 hover:text-techla-600 dark:hover:text-cyan-400 transition-colors"
            >
              IT Solutions
            </Link>
            <Link
              to="/contact"
              className="text-slate-700 dark:text-slate-200 hover:text-techla-600 dark:hover:text-cyan-400 transition-colors flex items-center gap-1"
            >
              <i className="fa-solid fa-headset text-[11px] text-techla-500 dark:text-cyan-400" />
              <span>Contact Us</span>
            </Link>
            <Link
              to="/track-order"
              className="px-2.5 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 transition-all flex items-center gap-1.5"
            >
              <i className="fa-solid fa-truck-fast text-[11px] text-emerald-500" />
              <span>{user ? 'My Orders' : 'Track Order'}</span>
            </Link>
          </nav>

          {/* Compact Track / My Orders Button for Mobile & Tablet/Laptop (< xl) so it's ALWAYS 1-click visible */}
          <Link
            to="/track-order"
            className="xl:hidden h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 shrink-0"
            title={user ? 'My Orders & Feedback' : 'Track Order & Feedback'}
            aria-label={user ? 'My Orders' : 'Track Order'}
          >
            <i className="fa-solid fa-truck-fast text-emerald-500 text-xs sm:text-sm" />
            <span className="hidden sm:inline">{user ? 'My Orders' : 'Track Order'}</span>
          </Link>

          {/* Search Icon Trigger Button (Click to Open / Close Search Bar) */}
          <button
            onClick={() => setSearchOpen(!searchOpen)}
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center transition-all active:scale-95 border ${
              searchOpen
                ? 'bg-techla-600 text-white border-techla-500 shadow-md shadow-techla-500/30'
                : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 border-slate-200 dark:border-white/10 text-slate-700 dark:text-white'
            }`}
            title={searchOpen ? 'Close Search' : 'Open Search'}
            aria-label="Search"
          >
            <i className={`fa-solid ${searchOpen ? 'fa-xmark text-sm' : 'fa-magnifying-glass text-techla-600 dark:text-cyan-400 text-sm'}`} />
          </button>

          {/* Theme Switcher */}
          <button
            onClick={toggleTheme}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-all active:scale-95"
            title="Toggle Light / Dark mode"
          >
            {theme === 'dark' ? (
              <i className="fa-solid fa-sun text-amber-400 text-sm" />
            ) : (
              <i className="fa-solid fa-moon text-slate-700 text-sm" />
            )}
          </button>

          {/* Auth Button (Desktop Navbar Only - Mobile uses Hamburger Drawer) */}
          {user ? (
            <div className="hidden lg:flex items-center gap-1.5 sm:gap-2">
              {isAdmin ? (
                <Link
                  to="/admin"
                  className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-xs font-bold flex items-center gap-1.5 transition-all"
                  title="Admin Dashboard"
                >
                  <i className="fa-solid fa-shield-halved text-xs" />
                  <span className="hidden sm:inline">Admin</span>
                </Link>
              ) : null}

              {/* Single Letter Avatar Circle (Click opens My Orders) */}
              <Link
                to="/my-orders"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-techla-600 to-cyan-500 text-white font-black text-xs sm:text-sm flex items-center justify-center shadow-md shadow-techla-500/20 uppercase ring-2 ring-white/10 select-none hover:scale-105 transition-transform"
                title={`My Orders (${user.name || user.email})`}
              >
                {user.avatar ? (
                  <img src={user.avatar} alt="User" className="w-full h-full object-cover rounded-xl" referrerPolicy="no-referrer" />
                ) : (
                  (user.name || user.email || 'U').charAt(0).toUpperCase()
                )}
              </Link>

              <button
                onClick={logout}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-rose-500/10 hover:text-rose-500 text-slate-500 flex items-center justify-center transition-colors"
                title="Logout"
              >
                <i className="fa-solid fa-right-from-bracket text-xs" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="hidden lg:flex px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 border border-slate-200 dark:border-white/10 text-slate-800 dark:text-white font-bold text-xs items-center gap-1.5 transition-all active:scale-95"
              title="Sign In / Register"
            >
              <i className="fa-solid fa-user text-techla-500 text-xs" />
              <span className="text-xs">Sign In</span>
            </button>
          )}

          {/* Cart Drawer Trigger */}
          <button
            onClick={() => setIsCartOpen(true)}
            className="relative px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-techla-600 hover:bg-techla-700 dark:bg-gradient-to-r dark:from-cyan-500 dark:to-techla-500 text-white font-extrabold text-xs shadow-md shadow-techla-600/30 flex items-center gap-1.5 sm:gap-2 transition-all transform active:scale-95"
            aria-label="Shopping Cart"
          >
            <i className="fa-solid fa-cart-shopping text-sm" />
            <span className="hidden sm:inline">Cart</span>
            {totalCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-emerald-400 text-slate-900 font-black text-[10px] flex items-center justify-center animate-bounce shadow">
                {totalCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* EXPANDABLE SLEEK SEARCH BAR OVERLAY (Opens on Click across Desktop & Mobile) */}
      {searchOpen && (
        <div className="w-full bg-slate-50/95 dark:bg-[#071126]/95 backdrop-blur-md border-t border-slate-200 dark:border-white/10 px-4 py-3 sm:py-3.5 shadow-lg animate-in slide-in-from-top-2 duration-150">
          <div className="max-w-3xl mx-auto flex items-center gap-3">
            <div className="relative flex-1 flex items-center">
              <i className="fa-solid fa-magnifying-glass absolute left-4 top-1/2 -translate-y-1/2 text-techla-500 dark:text-cyan-400 text-sm pointer-events-none" />
              <input
                type="text"
                autoFocus
                value={searchQuery || ''}
                onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
                placeholder="Search by Product Name, Model, Brand (e.g. Singer, Samsung, RTX 4060, S24, iPhone)..."
                className="w-full pl-11 pr-24 py-2.5 rounded-2xl bg-white dark:bg-[#0d1b38] border-2 border-slate-300 dark:border-cyan-500/50 text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-techla-500 dark:focus:border-cyan-400 focus:ring-4 focus:ring-techla-500/20 shadow-inner transition-all"
                style={{ color: 'inherit' }}
              />

              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange && onSearchChange('')}
                    className="w-6 h-6 rounded-full bg-slate-200 dark:bg-white/20 text-slate-600 dark:text-slate-200 hover:text-rose-500 flex items-center justify-center text-xs transition-colors"
                    title="Clear search"
                  >
                    <i className="fa-solid fa-xmark" />
                  </button>
                )}
                <span className="hidden sm:inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-300">
                  Live Search
                </span>
              </div>
            </div>

            {/* Close Search Overlay Button */}
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
              }}
              className="px-3.5 py-2 rounded-xl bg-slate-200 dark:bg-white/10 hover:bg-rose-500 hover:text-white text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              title="Close search bar"
            >
              <i className="fa-solid fa-xmark" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-techla-500/30 px-6 py-4 space-y-3 text-sm max-h-[80vh] overflow-y-auto">
          {user ? (
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-techla-600 to-cyan-500 text-white font-black text-sm flex items-center justify-center shadow-md shadow-techla-500/20 uppercase shrink-0 overflow-hidden">
                  {user.avatar ? (
                    <img src={user.avatar} alt={user.name || 'User'} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    (user.name || user.email || 'U').charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                    {user.name || user.email?.split('@')[0]}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {user.email}
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  logout();
                  setMobileMenuOpen(false);
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500 hover:text-white text-rose-500 font-bold text-xs shrink-0 transition-colors flex items-center gap-1.5"
              >
                <i className="fa-solid fa-right-from-bracket text-[11px]" />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                setIsAuthModalOpen(true);
              }}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-techla-600 to-blue-600 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-techla-500/20"
            >
              <i className="fa-solid fa-user" />
              <span>Sign In / Create Account</span>
            </button>
          )}

          {isAdmin && (
            <Link
              to="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 font-bold text-amber-500"
            >
              ⚡ Open Admin Dashboard
            </Link>
          )}

          <Link
            to="/track-order"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2 py-2 font-bold text-emerald-600 dark:text-emerald-400"
          >
            <i className="fa-solid fa-truck-fast text-xs w-4" />
            <span>{user ? 'My Orders & Feedback' : 'Track Order & Feedback'}</span>
          </Link>
          
          <div className="text-[11px] font-black uppercase tracking-wider text-slate-400 pt-1">
            Store Categories
          </div>
          <button
            onClick={() => handleCategoryClick('all')}
            className="block w-full text-left py-2 font-bold text-slate-900 dark:text-white hover:text-techla-600 flex items-center gap-2"
          >
            <i className="fa-solid fa-layer-group text-techla-600 dark:text-cyan-400 w-4" />
            <span>All Store Products</span>
          </button>

          {/* SENSE.LK HIERARCHICAL MOBILE CATEGORY ACCORDION */}
          <div className="space-y-1">
            {categories.map((cat) => {
              const catKey = cat.id || cat.slug;
              const isExpanded = expandedMobileCategory === catKey;
              const cols = Array.isArray(cat.columns) ? cat.columns : [];
              return (
                <div key={catKey} className="border border-slate-100 dark:border-white/5 rounded-xl overflow-hidden">
                  <div className="flex items-center justify-between p-2.5 bg-slate-50/50 dark:bg-white/[0.02]">
                    <button
                      onClick={() => handleCategoryClick(cat.name)}
                      className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-2 text-left truncate flex-1"
                    >
                      <i className={`fa-solid ${cat.icon || 'fa-layer-group'} text-techla-500 w-4 text-center shrink-0`} />
                      <span className="truncate">{cat.name}</span>
                    </button>
                    <button
                      onClick={() => setExpandedMobileCategory(isExpanded ? null : catKey)}
                      className="w-7 h-7 rounded-lg bg-slate-200/60 dark:bg-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0 ml-1"
                      aria-label="Expand category sub-items"
                    >
                      <i className={`fa-solid fa-chevron-down text-[10px] transition-transform ${isExpanded ? 'rotate-180 text-techla-600' : ''}`} />
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="p-3 bg-white dark:bg-[#071126] border-t border-slate-100 dark:border-white/5 space-y-3 animate-in fade-in duration-150">
                      {cols.map((col, cIdx) => (
                        <div key={cIdx} className="space-y-1">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-techla-600 dark:text-cyan-400 block pb-0.5 border-b border-slate-100 dark:border-white/5">
                            {col.title}
                          </span>
                          <div className="grid grid-cols-1 gap-1 pt-1">
                            {Array.isArray(col.items) && col.items.map((sub, sIdx) => (
                              <button
                                key={sIdx}
                                onClick={() => handleSubItemClick(sub)}
                                className="text-left text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-techla-600 py-0.5 truncate block"
                              >
                                • {sub}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="border-t border-slate-200 dark:border-white/10 pt-3 space-y-1">
            <Link
              to="/contact"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 font-bold text-emerald-600 dark:text-emerald-400"
            >
              📞 Contact Us &amp; Customer Support
            </Link>
            <Link
              to="/it-solutions"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 font-bold text-amber-600 dark:text-amber-400"
            >
              💻 IT Solutions & Digital Services
            </Link>
            <a
              href="#custom-order"
              onClick={handleRequestItemClick}
              className="block py-2 font-bold text-techla-600 dark:text-cyan-400"
            >
              🔍 Request Any Part / Appliance
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
