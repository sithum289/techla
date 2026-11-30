import React, { useState, useEffect } from 'react';
import { SENSE_CATEGORIES } from '../constants/categories';

export default function MobileQuickCategoryBar({ activeCategory, onSelectCategory }) {
  const [selectedDept, setSelectedDept] = useState(null);
  const [categories, setCategories] = useState(SENSE_CATEGORIES);

  useEffect(() => {
    fetch('http://localhost:5000/api/categories')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setCategories(data);
        }
      })
      .catch(() => {});
  }, []);

  // Clicking the department button or arrow toggles the subcategory pills strictly IN-PLACE (without auto-scrolling down)
  const handleToggleDept = (e, dept) => {
    e.stopPropagation();
    if (selectedDept?.id === dept.id) {
      setSelectedDept(null);
    } else {
      setSelectedDept(dept);
    }
  };

  // Clicking the department name directly filters the store and smoothly brings products into view
  const handleDeptSelect = (dept) => {
    if (onSelectCategory) onSelectCategory(dept.name);
    const storeEl = document.getElementById('store');
    if (storeEl) storeEl.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSubItemSelect = (subItem) => {
    if (onSelectCategory) onSelectCategory(subItem);
    setSelectedDept(null);
    const storeEl = document.getElementById('store');
    if (storeEl) storeEl.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="sm:hidden bg-white/95 dark:bg-[#071126]/95 backdrop-blur-md border-b border-slate-200 dark:border-white/10 sticky top-16 z-30 px-3 py-2.5 shadow-sm transition-all">
      <div className="flex items-center justify-between mb-2 px-1">
        <span className="text-xs font-black uppercase tracking-wider text-techla-600 dark:text-cyan-400 flex items-center gap-1.5">
          <i className="fa-solid fa-layer-group text-techla-500" />
          <span>Sense.lk Categories</span>
        </span>
        <span className="text-[11px] text-slate-400 font-medium">Swipe & tap to explore →</span>
      </div>

      {/* Level 1: Primary Department Scroll Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-none">
        {/* All Products Pill */}
        <button
          onClick={() => {
            setSelectedDept(null);
            onSelectCategory('all');
          }}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 transition-all active:scale-95 ${
            activeCategory === 'all' && !selectedDept
              ? 'bg-techla-600 text-white shadow-md shadow-techla-500/30 ring-2 ring-cyan-400/50'
              : 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200'
          }`}
        >
          <i className="fa-solid fa-boxes-stacked text-[11px]" />
          <span>All Items</span>
        </button>

        {/* Sense.lk Departments */}
        {categories.map((dept) => {
          const deptKey = dept.id || dept.slug;
          const isDeptActive = selectedDept?.id === dept.id || selectedDept?.slug === dept.slug || activeCategory === dept.name;
          return (
            <div
              key={deptKey}
              className={`flex items-center rounded-xl shrink-0 transition-all ${
                isDeptActive
                  ? 'bg-techla-600 text-white shadow-md shadow-techla-500/30 ring-2 ring-cyan-400/50'
                  : 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/15'
              }`}
            >
              {/* Tap Name to filter store and scroll to products */}
              <button
                type="button"
                onClick={() => handleDeptSelect(dept)}
                className="flex items-center gap-1.5 pl-3.5 pr-2 py-2 text-xs font-bold shrink-0 active:scale-95 transition-transform"
              >
                <i className={`fa-solid ${dept.icon || 'fa-layer-group'} text-xs ${isDeptActive ? 'text-white' : 'text-techla-500 dark:text-cyan-400'}`} />
                <span>{dept.name}</span>
              </button>

              {/* Tap Arrow ONLY to toggle subcategories dropdown in-place WITHOUT scrolling down */}
              <button
                type="button"
                onClick={(e) => handleToggleDept(e, dept)}
                className={`pr-3 pl-1 py-2 text-[10px] shrink-0 border-l ${
                  isDeptActive ? 'border-white/20 text-white' : 'border-slate-200 dark:border-white/10 text-slate-400'
                }`}
                title="View subcategories"
                aria-label={`Toggle ${dept.name} subcategories`}
              >
                <i className={`fa-solid fa-chevron-down transition-transform duration-200 ${(selectedDept?.id === dept.id || selectedDept?.slug === dept.slug) ? 'rotate-180 text-amber-300' : ''}`} />
              </button>
            </div>
          );
        })}
      </div>

      {/* Level 2: Expanded Subcategory Drawer for Active Department (Matching Desktop Columns) */}
      {selectedDept && (
        <div className="mt-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-3 animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-2">
            <span className="font-heading font-black text-xs text-techla-600 dark:text-cyan-400 flex items-center gap-1.5 uppercase">
              <i className={`fa-solid ${selectedDept.icon}`} />
              <span>{selectedDept.name}</span>
            </span>
            <button
              onClick={() => setSelectedDept(null)}
              className="text-[11px] font-bold text-slate-400 hover:text-rose-500 flex items-center gap-1"
            >
              <i className="fa-solid fa-xmark" />
              <span>Close</span>
            </button>
          </div>

          {/* Render 3 Subcategory Columns */}
          <div className="space-y-2.5 max-h-56 overflow-y-auto">
            {selectedDept.columns.map((col, cIdx) => (
              <div key={cIdx} className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block border-b border-slate-200 dark:border-white/5 pb-0.5">
                  {col.title}
                </span>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {col.items.map((sub, sIdx) => (
                    <button
                      key={sIdx}
                      onClick={() => handleSubItemSelect(sub)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-white/10 hover:bg-techla-500 hover:text-white border border-slate-200 dark:border-white/10 text-[11px] font-semibold text-slate-700 dark:text-slate-300 transition-all active:scale-95"
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
