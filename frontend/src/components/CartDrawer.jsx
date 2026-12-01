import React, { useState } from 'react';
import { useCart } from '../context/CartContext';
import GuestCheckoutModal from './GuestCheckoutModal';
import QuotationModal from './QuotationModal';

export default function CartDrawer() {
  const {
    cartItems,
    isCartOpen,
    setIsCartOpen,
    removeFromCart,
    updateQty,
    clearCart,
    totalAmount,
    totalCount,
    checkoutWhatsApp
  } = useCart();

  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isQuotationOpen, setIsQuotationOpen] = useState(false);

  if (!isCartOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-[120] overflow-hidden">
        {/* Backdrop */}
        <div
          onClick={() => setIsCartOpen(false)}
          className="absolute inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
        />

        {/* Full-width on mobile (no right-side clipping), max-w-md drawer on sm+ */}
        <div className="absolute inset-y-0 right-0 w-full sm:max-w-md flex">
          <div className="w-full h-full max-h-[100dvh] bg-white dark:bg-[#071126] sm:border-l border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden">
            
            {/* Header */}
            <div className="px-4 py-3.5 sm:p-6 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-techla-500/10 dark:bg-techla-500/20 text-techla-600 dark:text-cyanGlow flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-cart-shopping text-base sm:text-lg" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-heading text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                    Your Shopping Cart
                  </h3>
                  <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                    {totalCount} {totalCount === 1 ? 'item' : 'items'} selected
                  </span>
                </div>
              </div>

              <button
                onClick={() => setIsCartOpen(false)}
                className="w-9 h-9 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-rose-500 hover:text-white text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors shrink-0"
                aria-label="Close cart"
              >
                <i className="fa-solid fa-xmark text-sm" />
              </button>
            </div>

            {/* Cart Items List */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-6 space-y-3 sm:space-y-4">
              {cartItems.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-4 text-slate-400 py-10">
                  <div className="w-20 h-20 rounded-2xl bg-slate-100 dark:bg-white/5 flex items-center justify-center text-3xl text-slate-300 dark:text-slate-600">
                    <i className="fa-solid fa-basket-shopping" />
                  </div>
                  <div>
                    <h4 className="font-heading font-bold text-slate-800 dark:text-slate-200 text-lg">
                      Your cart is empty
                    </h4>
                    <p className="text-xs text-slate-500 mt-1 max-w-xs">
                      Browse our Smart Devices, Accessories & Home Appliances and click "Add" to start your order.
                    </p>
                  </div>
                  <button
                    onClick={() => setIsCartOpen(false)}
                    className="px-5 py-2.5 rounded-xl bg-techla-500 text-white font-bold text-xs shadow-lg shadow-techla-500/30 hover:bg-techla-600 transition-all"
                  >
                    Start Shopping
                  </button>
                </div>
              ) : (
                cartItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 sm:p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/5 flex gap-3 items-center"
                  >
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 overflow-hidden flex items-center justify-center shrink-0">
                      {item.image ? (
                        <img src={item.image} alt={item.title} className="w-full h-full object-contain p-1" />
                      ) : (
                        <i className="fa-solid fa-microchip text-slate-400 text-lg" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h5 className="font-bold text-xs text-slate-900 dark:text-white line-clamp-2 leading-snug">
                        {item.title}
                      </h5>
                      <div className="text-[11px] font-tech font-bold text-techla-600 dark:text-cyanGlow mt-0.5">
                        LKR {Number(item.price).toLocaleString()}
                      </div>
                      
                      <div className="flex items-center gap-2 mt-1.5">
                        <button
                          onClick={() => updateQty(item.id, (item.qty || 1) - 1)}
                          className="w-6 h-6 rounded bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-white text-xs font-bold flex items-center justify-center active:scale-95"
                        >
                          -
                        </button>
                        <span className="text-xs font-bold font-tech px-1.5 text-slate-900 dark:text-white">
                          {item.qty || 1}
                        </span>
                        <button
                          onClick={() => updateQty(item.id, (item.qty || 1) + 1)}
                          className="w-6 h-6 rounded bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-white text-xs font-bold flex items-center justify-center active:scale-95"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <button
                      onClick={() => removeFromCart(item.id)}
                      className="text-slate-400 hover:text-rose-500 transition-colors p-1.5 shrink-0"
                      title="Remove item"
                    >
                      <i className="fa-solid fa-trash-can text-sm" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Footer Checkout Summary */}
            {cartItems.length > 0 && (
              <div className="p-4 sm:p-6 border-t border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-[#050b18] space-y-3 sm:space-y-4 shrink-0">
                <div className="space-y-1.5 sm:space-y-2 text-sm">
                  <div className="flex justify-between text-slate-500 dark:text-slate-400 text-xs">
                    <span>Subtotal</span>
                    <span className="font-tech font-bold text-slate-800 dark:text-slate-200">
                      LKR {totalAmount.toLocaleString()}
                    </span>
                  </div>
                  <div className="hidden sm:flex justify-between text-slate-500 dark:text-slate-400 text-xs">
                    <span>Showroom Pickup</span>
                    <span className="text-emerald-500 font-bold">FREE</span>
                  </div>
                  <div className="flex justify-between text-slate-500 dark:text-slate-400 text-xs">
                    <span>Island-wide Delivery</span>
                    <span className="text-techla-600 dark:text-cyanGlow font-bold">Available</span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 dark:border-white/10 flex justify-between items-baseline gap-2">
                    <span className="font-heading font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                      Total
                    </span>
                    <span className="font-tech text-lg sm:text-xl font-extrabold text-techla-600 dark:text-cyanGlow">
                      LKR {totalAmount.toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2">
                  <button
                    onClick={() => setIsCheckoutOpen(true)}
                    className="w-full py-3 sm:py-3.5 px-3 sm:px-4 rounded-xl bg-gradient-to-r from-techla-600 to-blue-600 hover:from-techla-500 hover:to-blue-500 text-white font-bold text-xs sm:text-sm shadow-xl shadow-techla-500/25 flex items-center justify-center gap-2 transition-all transform active:scale-95"
                  >
                    <i className="fa-solid fa-truck-fast text-sm sm:text-base" />
                    <span>Place Order (Checkout)</span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => checkoutWhatsApp()}
                      className="py-2.5 px-2 sm:px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 transition-all whitespace-nowrap"
                    >
                      <i className="fa-brands fa-whatsapp text-sm shrink-0" />
                      <span>WhatsApp</span>
                    </button>

                    <button
                      onClick={() => setIsQuotationOpen(true)}
                      className="py-2.5 px-2 sm:px-3 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-cyan-400 border border-blue-500/30 font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 transition-all whitespace-nowrap"
                      title="Download PDF Quotation for Cart Items"
                    >
                      <i className="fa-solid fa-file-invoice text-xs sm:text-sm shrink-0" />
                      <span>Quotation PDF</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-0.5">
                    <button
                      onClick={clearCart}
                      className="text-[11px] text-slate-400 hover:text-rose-500 transition-colors font-semibold"
                    >
                      Clear Cart
                    </button>
                    <span className="text-[10px] text-slate-500 flex items-center gap-1">
                      <i className="fa-solid fa-shield-check text-emerald-500" /> Official Agent Warranty
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <GuestCheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
      />

      {isQuotationOpen && (
        <QuotationModal
          isOpen={isQuotationOpen}
          onClose={() => setIsQuotationOpen(false)}
          items={cartItems}
          totalAmount={totalAmount}
        />
      )}
    </>
  );
}
