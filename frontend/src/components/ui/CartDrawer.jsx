import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X, ShoppingBag, Plus, Minus, Trash2, ArrowRight } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatPKR } from '../../utils/currency';

const CartDrawer = () => {
  const {
    cartItems,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateQuantity,
    removeFromCart,
    subtotal,
    comboDiscount,
    totalCartCount,
    freeDeliveryRemaining,
    freeDeliveryProgress,
    settings
  } = useCart();
  const { t } = useLanguage();
  const navigate = useNavigate();

  return (
    <AnimatePresence>
      {cartDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end no-print">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCartDrawerOpen(false)}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="relative z-10 w-full max-w-md bg-white dark:bg-[#0F172A] h-full shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800"
          >
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#DC2626]" />
                <h2 className="font-heading font-black text-lg text-[#0F172A] dark:text-white">
                  Your Cart ({totalCartCount})
                </h2>
              </div>
              <button
                onClick={() => setCartDrawerOpen(false)}
                aria-label="Close Cart Drawer"
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {cartItems.length > 0 && (
              <div className="px-5 py-3 bg-slate-50 dark:bg-[#1E293B] border-b border-slate-200 dark:border-slate-800">
                <p className="text-[11px] font-bold mb-1.5 text-[#0F172A] dark:text-white">
                  {freeDeliveryRemaining === 0
                    ? '🎉 Unlocked FREE Delivery!'
                    : `Add ${formatPKR(freeDeliveryRemaining)} more for FREE Delivery (${formatPKR(settings?.freeDeliveryThreshold || 2500)})`}
                </p>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#DC2626] to-[#F59E0B] transition-all"
                    style={{ width: `${freeDeliveryProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {cartItems.length === 0 ? (
                <div className="text-center py-16 space-y-3">
                  <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto" />
                  <p className="font-bold text-sm">{t('cartEmpty')}</p>
                  <button
                    onClick={() => {
                      setCartDrawerOpen(false);
                      navigate('/menu');
                    }}
                    className="bg-[#DC2626] text-white px-5 py-2.5 rounded-xl text-xs font-bold"
                  >
                    {t('exploreMenu')}
                  </button>
                </div>
              ) : (
                cartItems.map((item) => (
                  <div
                    key={item.cartKey}
                    className="bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-3 flex gap-3 items-center"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/images/menu/classic-smoky-bbq-beef-burger.jpg';
                      }}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 bg-slate-200"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-xs text-[#0F172A] dark:text-white truncate">{item.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.size}
                        {item.addOns?.length ? ` • +${item.addOns.length} add-on` : ''}
                      </p>
                      {item.comboGroupId && (
                        <button
                          type="button"
                          onClick={() => {
                            setCartDrawerOpen(false);
                            navigate(`/meal-builder?editCombo=${encodeURIComponent(item.comboGroupId)}`);
                          }}
                          className="text-[10px] font-bold text-[#DC2626] dark:text-[#F59E0B] hover:underline mt-0.5"
                        >
                          Edit Meal Combo
                        </button>
                      )}
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center gap-2 bg-white dark:bg-[#0F172A] rounded-lg px-2 py-0.5 border border-slate-200 dark:border-slate-700">
                          <button onClick={() => updateQuantity(item.cartKey, item.quantity - 1)} aria-label="Decrease">
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-black">{item.quantity}</span>
                          <button onClick={() => updateQuantity(item.cartKey, item.quantity + 1)} aria-label="Increase">
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="font-black text-xs text-[#DC2626] dark:text-[#F59E0B]">
                          {formatPKR(item.itemTotal)}
                        </span>
                      </div>
                    </div>
                    <button onClick={() => removeFromCart(item.cartKey)} className="text-slate-400 hover:text-[#DC2626]">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {cartItems.length > 0 && (
              <div className="p-5 border-t border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50 dark:bg-[#1E293B]">
                {comboDiscount > 0 && (
                  <div className="flex justify-between text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    <span>Combo Savings</span>
                    <span>-{formatPKR(comboDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-black">
                  <span>Subtotal</span>
                  <span className="text-[#DC2626] dark:text-[#F59E0B]">{formatPKR(subtotal - comboDiscount)}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/cart"
                    onClick={() => setCartDrawerOpen(false)}
                    className="text-center py-3 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Full Cart
                  </Link>
                  <button
                    onClick={() => {
                      setCartDrawerOpen(false);
                      navigate('/checkout');
                    }}
                    className="bg-[#DC2626] hover:bg-[#B91C1C] text-white py-3 rounded-xl text-xs font-black flex items-center justify-center gap-1"
                  >
                    {t('checkout')} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};

export default CartDrawer;
