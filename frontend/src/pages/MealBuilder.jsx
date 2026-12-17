import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Check, ShoppingBag, ArrowRight, Flame } from 'lucide-react';
import API from '../api/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatPKR } from '../utils/currency';

const MealBuilder = () => {
  const { addToCart, setCartDrawerOpen } = useCart();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [options, setOptions] = useState({ mains: [], sides: [], drinks: [], desserts: [] });
  const [selected, setSelected] = useState({ mainId: '', sideId: '', drinkId: '', dessertId: '' });
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    API.get('/meal-deals/options')
      .then((res) => setOptions(res.data?.slots || { mains: [], sides: [], drinks: [], desserts: [] }))
      .catch(() => toast.error('Unable to load meal builder catalog'))
      .finally(() => setLoading(false));
  }, [toast]);

  useEffect(() => {
    const chosen = Object.values(selected).filter(Boolean);
    if (chosen.length === 0) {
      setQuote(null);
      return;
    }
    API.post('/meal-deals/calculate', { slots: selected, quantity: 1 })
      .then((res) => setQuote(res.data))
      .catch(() => {});
  }, [selected]);

  const slotDefs = [
    { key: 'mainId', label: '1. Pick Your Main Dish', items: options.mains },
    { key: 'sideId', label: '2. Add Crispy Fries or Snack', items: options.sides },
    { key: 'drinkId', label: '3. Choose Chilled Drink or Shake', items: options.drinks },
    { key: 'dessertId', label: '4. Finish With Dessert or Ice Cream', items: options.desserts }
  ];

  const chosenProducts = slotDefs
    .map((s) => s.items.find((p) => p._id === selected[s.key]))
    .filter(Boolean);

  const handleAddComboToCart = () => {
    if (chosenProducts.length === 0) return;
    chosenProducts.forEach((p) =>
      addToCart(p, 1, { size: 'Regular', sizeExtra: 0, addOns: [], specialInstructions: 'Custom Meal Deal Builder' })
    );
    toast.success(`Added ${chosenProducts.length}-item custom combo to cart!`);
    setCartDrawerOpen(true);
  };

  const handleInstantComboOrder = async () => {
    if (!user) {
      handleAddComboToCart();
      navigate('/checkout');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await API.post('/meal-deals/order', {
        slots: selected,
        orderType: 'pickup',
        customerInfo: {
          name: user.name,
          phone: user.phone || '03000000000',
          email: user.email
        }
      });
      toast.success(`Meal Deal Order #${data.order.orderNumber} placed with ${quote?.discountPercent || 0}% combo savings!`);
      navigate(`/order-confirmation/${data.order.orderNumber}`, { state: { order: data.order } });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to place combo order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="bg-gradient-to-r from-[#0F172A] to-[#1E293B] text-white rounded-3xl p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-slate-800">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest bg-[#DC2626] px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" /> Custom Meal Deal Builder
            </span>
            <h1 className="font-heading font-black text-3xl sm:text-4xl">Build Your Own Combo & Save Up to 15%</h1>
            <p className="text-xs text-slate-300">
              2 items = 8% OFF • 3 items = 12% OFF • Full 4-course feast = 15% OFF (verified server-side in PKR)
            </p>
          </div>
          {quote && (
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 text-right shrink-0">
              <p className="text-xs text-[#F59E0B] font-bold">
                {quote.slotCount} Items Selected • {quote.discountPercent}% Combo Savings
              </p>
              <p className="text-2xl font-black">{formatPKR(quote.finalComboPricePKR)}</p>
              {quote.comboDiscountPKR > 0 && (
                <p className="text-xs text-emerald-400">You Save {formatPKR(quote.comboDiscountPKR)}!</p>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <div className="h-64 rounded-3xl bg-white dark:bg-[#1E293B] animate-pulse" />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-8">
              {slotDefs.map((slot) => (
                <div key={slot.key} className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-4">
                  <h2 className="font-heading font-black text-lg">{slot.label}</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {slot.items.slice(0, 8).map((item) => {
                      const active = selected[slot.key] === item._id;
                      const price = item.discountPrice > 0 ? item.discountPrice : item.price;
                      return (
                        <button
                          key={item._id}
                          type="button"
                          onClick={() => setSelected((prev) => ({ ...prev, [slot.key]: active ? '' : item._id }))}
                          className={`text-left rounded-2xl border p-2.5 transition-all relative ${
                            active
                              ? 'border-[#DC2626] ring-2 ring-[#DC2626]/25 bg-red-50/40 dark:bg-red-950/20'
                              : 'border-slate-200 dark:border-slate-700 hover:border-[#F59E0B]'
                          }`}
                        >
                          {active && (
                            <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#DC2626] text-white flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                          <div className="w-full aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 mb-2">
                            <img
                              src={item.image || '/images/menu/classic-smoky-bbq-beef-burger.jpg'}
                              alt={item.name}
                              loading="lazy"
                              decoding="async"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = '/images/menu/classic-smoky-bbq-beef-burger.jpg';
                              }}
                              className="w-full h-full object-cover block"
                            />
                          </div>
                          <p className="font-bold text-xs line-clamp-1">{item.name}</p>
                          <p className="font-black text-xs text-[#DC2626] dark:text-[#F59E0B]">{formatPKR(price)}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-4">
              <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-4 sticky top-24">
                <h2 className="font-heading font-black text-xl flex items-center gap-2">
                  <Flame className="w-5 h-5 text-[#DC2626]" /> Your Custom Combo
                </h2>
                {chosenProducts.length === 0 ? (
                  <p className="text-xs text-slate-500">Pick items from the left to unlock automatic combo savings.</p>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    {chosenProducts.map((p) => (
                      <div key={p._id} className="flex items-center justify-between gap-2 font-bold">
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={p.image || '/images/menu/classic-smoky-bbq-beef-burger.jpg'}
                            alt={p.name}
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = '/images/menu/classic-smoky-bbq-beef-burger.jpg';
                            }}
                            className="w-9 h-9 rounded-lg object-cover shrink-0 bg-slate-100 dark:bg-slate-800"
                          />
                          <span className="truncate">{p.name}</span>
                        </div>
                        <span className="shrink-0">{formatPKR(p.discountPrice > 0 ? p.discountPrice : p.price)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {quote && (
                  <div className="border-t border-slate-200 dark:border-slate-700 pt-3 space-y-1.5 text-xs">
                    <div className="flex justify-between"><span>Items Value</span><span>{formatPKR(quote.itemsSubtotalPKR)}</span></div>
                    <div className="flex justify-between text-emerald-600 font-bold">
                      <span>Combo Discount ({quote.discountPercent}%)</span>
                      <span>-{formatPKR(quote.comboDiscountPKR)}</span>
                    </div>
                    <div className="flex justify-between text-lg font-black text-[#DC2626] dark:text-[#F59E0B] pt-1">
                      <span>Combo Total</span><span>{formatPKR(quote.finalComboPricePKR)}</span>
                    </div>
                  </div>
                )}

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    disabled={chosenProducts.length === 0 || submitting}
                    onClick={handleInstantComboOrder}
                    className="w-full bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-white py-3 rounded-xl font-black text-xs inline-flex items-center justify-center gap-2"
                  >
                    Instant Pickup Combo Order <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={chosenProducts.length === 0}
                    onClick={handleAddComboToCart}
                    className="w-full bg-[#0F172A] dark:bg-slate-800 disabled:opacity-50 text-white py-3 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-2"
                  >
                    <ShoppingBag className="w-4 h-4" /> Add Selected Items to Cart
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MealBuilder;
