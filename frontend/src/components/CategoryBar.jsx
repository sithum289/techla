import React from 'react';
import { DEFAULT_STORE_CARDS } from '../constants/storeCards';

const SUBCATEGORY_ICONS = [
  { match: ['phone', 'mobile'], icon: 'fa-mobile-screen' },
  { match: ['laptop', 'notebook'], icon: 'fa-laptop' },
  { match: ['tv', 'display', 'projector'], icon: 'fa-tv' },
  { match: ['board'], icon: 'fa-chalkboard' },
  { match: ['computer', 'hardware', 'pc'], icon: 'fa-microchip' },
  { match: ['tablet', 'ipad'], icon: 'fa-tablet-screen-button' },
  { match: ['gaming', 'console'], icon: 'fa-gamepad' },
  { match: ['earbud', 'headphone', 'audio', 'sound'], icon: 'fa-headphones-simple' },
  { match: ['charger', 'power bank', 'battery'], icon: 'fa-battery-full' },
  { match: ['keyboard', 'mouse', 'peripheral'], icon: 'fa-keyboard' },
  { match: ['cctv', 'security', 'camera'], icon: 'fa-video' },
  { match: ['network', 'router', 'wifi'], icon: 'fa-wifi' },
  { match: ['cable', 'hub', 'adapter'], icon: 'fa-plug' },
  { match: ['watch', 'wearable'], icon: 'fa-clock' },
  { match: ['fridge', 'refrigerator', 'freezer'], icon: 'fa-temperature-arrow-down' },
  { match: ['wash'], icon: 'fa-soap' },
  { match: ['kitchen', 'blender', 'oven', 'air fryer'], icon: 'fa-blender' },
  { match: ['air conditioner', 'ac', 'fan', 'cool'], icon: 'fa-fan' },
  { match: ['clean', 'home care', 'vacuum'], icon: 'fa-spray-can-sparkles' },
  { match: ['solar', 'ups', 'power'], icon: 'fa-bolt' },
  { match: ['water', 'purifier'], icon: 'fa-droplet' },
  { match: ['iron', 'garment'], icon: 'fa-shirt' },
];

export function getSubcategoryIcon(name, fallback = 'fa-tag') {
  const lower = (name || '').toLowerCase();
  for (const rule of SUBCATEGORY_ICONS) {
    if (rule.match.some((k) => lower.includes(k))) {
      return rule.icon;
    }
  }
  return fallback;
}

export default function CategoryBar({ activeCategory, setActiveCategory, storeCards, activeCard }) {
  const cardsList = Array.isArray(storeCards) && storeCards.length > 0 ? storeCards : DEFAULT_STORE_CARDS;

  // If viewing a specific Storefront Card (e.g. Smart Devices), show ONLY that card's dynamic subcategories
  // Otherwise (All Products), show all subcategories from all 3 cards
  const subcategories = activeCard
    ? activeCard.subcategories || []
    : Array.from(new Set(cardsList.flatMap((c) => c.subcategories || [])));

  const allLabel = activeCard ? `All ${activeCard.name}` : 'All Products';
  const allValue = activeCard ? activeCard.name : 'all';
  const isAllSelected =
    activeCard
      ? (activeCategory || '').toLowerCase() === activeCard.name.toLowerCase()
      : !activeCategory || activeCategory === 'all';

  return (
    <section id="categories" className="py-5 sm:py-6 bg-white dark:bg-[#071126] border-b border-slate-200 dark:border-white/5 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="font-heading text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-techla-500 animate-pulse" />
              <span>{activeCard ? `${activeCard.name} Categories` : 'All Store Categories'}</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeCard
                ? `Tap any category below to filter ${activeCard.name}`
                : 'Browse Smart Devices, Smart Accessories & Home Appliances with Official Warranty'}
            </p>
          </div>
          <span className="text-xs font-bold text-techla-600 dark:text-cyanGlow hidden sm:inline-flex items-center gap-1.5">
            <i className="fa-solid fa-shield-check text-emerald-500" /> Authorized Agent Barcode Warranty
          </span>
        </div>

        {/* Horizontal Scroll on Mobile / Grid on Desktop */}
        <div className="flex sm:grid sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3 overflow-x-auto sm:overflow-x-visible pb-2 sm:pb-0 scrollbar-none">
          {/* 'All' Card */}
          <button
            type="button"
            onClick={() => setActiveCategory(allValue)}
            className={`min-w-[130px] sm:min-w-0 p-3 rounded-2xl text-left border transition-all flex items-center sm:flex-col sm:items-start gap-2.5 sm:gap-2 shrink-0 ${
              isAllSelected
                ? 'bg-techla-600 text-white border-techla-500 shadow-lg shadow-techla-500/25'
                : 'bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200'
            }`}
          >
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                isAllSelected ? 'bg-white/20 text-white' : 'bg-techla-500/10 text-techla-600 dark:text-cyanGlow'
              }`}
            >
              <i className={`fa-solid ${activeCard?.icon || 'fa-layer-group'} text-sm`} />
            </div>
            <div className="min-w-0">
              <h4 className="font-heading font-bold text-xs tracking-tight truncate">
                {allLabel}
              </h4>
              <span className={`text-[10px] block truncate ${isAllSelected ? 'text-white/80' : 'text-slate-400'}`}>
                View All
              </span>
            </div>
          </button>

          {/* Dynamic Subcategories */}
          {subcategories.map((sub) => {
            const isActive = (activeCategory || '').toLowerCase() === sub.toLowerCase();
            const iconClass = getSubcategoryIcon(sub, activeCard?.icon || 'fa-tag');
            return (
              <button
                key={sub}
                type="button"
                onClick={() => setActiveCategory(sub)}
                className={`min-w-[135px] sm:min-w-0 p-3 rounded-2xl text-left border transition-all flex items-center sm:flex-col sm:items-start gap-2.5 sm:gap-2 shrink-0 ${
                  isActive
                    ? 'bg-techla-600 text-white border-techla-500 shadow-lg shadow-techla-500/25'
                    : 'bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    isActive ? 'bg-white/20 text-white' : 'bg-techla-500/10 text-techla-600 dark:text-cyanGlow'
                  }`}
                >
                  <i className={`fa-solid ${iconClass} text-sm`} />
                </div>
                <div className="min-w-0">
                  <h4 className="font-heading font-bold text-xs tracking-tight line-clamp-1">
                    {sub}
                  </h4>
                  <span className={`text-[10px] block truncate ${isActive ? 'text-white/80' : 'text-slate-400'}`}>
                    {activeCard ? activeCard.name : 'Browse'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
