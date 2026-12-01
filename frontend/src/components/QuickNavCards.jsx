import React from 'react';
import { useNavigate } from 'react-router-dom';
import { DEFAULT_STORE_CARDS } from '../constants/storeCards';

const CARD_STYLES = {
  'smart-devices': {
    gradient: 'from-blue-600 to-cyan-500',
    glow: 'group-hover:shadow-cyan-500/25',
    borderHover: 'hover:border-cyan-500/60',
    badgeBg: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
    path: '/catalog/smart-devices',
    ctaLabel: 'Browse Devices',
    fallbackSubtitle: 'Phones, Laptops, Smart TVs, Smart Boards & PCs',
  },
  'smart-accessories': {
    gradient: 'from-violet-600 to-indigo-500',
    glow: 'group-hover:shadow-indigo-500/25',
    borderHover: 'hover:border-indigo-500/60',
    badgeBg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
    path: '/catalog/smart-accessories',
    ctaLabel: 'Browse Accessories',
    fallbackSubtitle: 'Chargers, Earbuds, Gadgets, CCTV & Routers',
  },
  'home-appliances': {
    gradient: 'from-emerald-600 to-teal-500',
    glow: 'group-hover:shadow-emerald-500/25',
    borderHover: 'hover:border-emerald-500/60',
    badgeBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    path: '/catalog/home-appliances',
    ctaLabel: 'Browse Appliances',
    fallbackSubtitle: 'Fridges, Washers, ACs & Kitchen Appliances',
  },
};

export default function QuickNavCards({ storeCards, onSelectCategory }) {
  const navigate = useNavigate();
  const activeStoreCards =
    Array.isArray(storeCards) && storeCards.length > 0 ? storeCards : DEFAULT_STORE_CARDS;

  const productCards = activeStoreCards.map((card) => {
    const style = CARD_STYLES[card.cardKey] || CARD_STYLES['smart-devices'];
    const subs = Array.isArray(card.subcategories) ? card.subcategories : [];
    const dynamicSubtitle =
      subs.length > 0
        ? subs.slice(0, 4).join(', ') + (subs.length > 4 ? ' & more' : '')
        : style.fallbackSubtitle;

    return {
      id: card.name,
      cardKey: card.cardKey,
      title: card.name,
      subtitle: dynamicSubtitle,
      icon: card.icon || 'fa-layer-group',
      ...style,
    };
  });

  const navCards = [
    ...productCards,
    {
      id: 'IT Solutions',
      cardKey: 'it-solutions',
      title: 'IT Solutions',
      subtitle: 'Web, POS Systems, Mobile Apps, CCTV & Tech',
      icon: 'fa-laptop-code',
      gradient: 'from-amber-500 to-orange-600',
      glow: 'group-hover:shadow-amber-500/25',
      borderHover: 'hover:border-amber-500/60',
      badgeBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      path: '/it-solutions',
      ctaLabel: 'Explore Services',
    },
  ];

  const handleCardClick = (card) => {
    if (card.path.startsWith('/catalog') && onSelectCategory) {
      onSelectCategory(card.id, false);
    }
    navigate(card.path);
  };

  return (
    <section className="relative z-20 py-5 sm:py-8 bg-slate-50 dark:bg-[#050813] transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {navCards.map((card) => (
            <button
              key={card.cardKey}
              type="button"
              onClick={() => handleCardClick(card)}
              className={`group relative text-left p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#071126] border border-slate-200 dark:border-white/10 transition-all duration-300 shadow-sm hover:shadow-xl hover:-translate-y-1 active:scale-[0.98] flex flex-col justify-between overflow-hidden ${card.glow} ${card.borderHover}`}
            >
              {/* Subtle Top Gradient Accent Line */}
              <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${card.gradient} opacity-80 group-hover:opacity-100 transition-opacity`} />

              <div className="space-y-2.5 sm:space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-gradient-to-br ${card.gradient} text-white flex items-center justify-center shadow-md transition-transform duration-300 group-hover:scale-110`}
                  >
                    <i className={`fa-solid ${card.icon} text-base sm:text-xl`} />
                  </div>

                  <span className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full ${card.badgeBg} flex items-center justify-center transition-transform duration-300 group-hover:translate-x-1`}>
                    <i className="fa-solid fa-arrow-right text-[10px] sm:text-xs" />
                  </span>
                </div>

                <div>
                  <h3 className="font-heading font-black text-sm sm:text-base lg:text-lg text-slate-900 dark:text-white tracking-tight leading-snug group-hover:text-techla-600 dark:group-hover:text-cyan-400 transition-colors">
                    {card.title}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 sm:mt-1 leading-relaxed line-clamp-2">
                    {card.subtitle}
                  </p>
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-techla-600 dark:text-cyan-400">
                <span>{card.ctaLabel}</span>
                <i className="fa-solid fa-chevron-right text-[9px] transition-transform group-hover:translate-x-1" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
