import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Utensils,
  ShoppingBag,
  Sparkles,
  Plus,
  Minus,
  Trash2,
  Printer,
  RotateCcw,
  CheckCircle2,
  CreditCard,
  Banknote,
  SlidersHorizontal,
  ArrowLeft,
  MonitorSmartphone,
  Sun,
  Moon
} from 'lucide-react';
import API from '../api/api';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import { formatPKR } from '../utils/currency';
import FoodCustomizerModal from '../components/ui/FoodCustomizerModal';

const Kiosk = () => {
  const { toast } = useToast();
  const { isDark, toggleTheme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [kioskSettings, setKioskSettings] = useState({
    enabled: true,
    idleTimeoutSeconds: 90,
    autoResetSeconds: 12,
    allowDineIn: true,
    allowTakeaway: true,
    allowCashAtCounter: true,
    allowOnlinePayment: true,
    requireTableForDineIn: true,
    welcomeTitle: 'Order Fresh at Touch Kiosk',
    welcomeSubtitle: 'Browse all 16 categories, customize your meal, and get an instant kitchen token!'
  });
  const [restaurant, setRestaurant] = useState({ name: 'ASIA CAFE', taxPercent: 15, address: '' });
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [tables, setTables] = useState([]);
  const [mealDeals, setMealDeals] = useState({ mains: [], sides: [], drinks: [], desserts: [] });
  const [paymentConfig, setPaymentConfig] = useState({ anyOnlineConfigured: false, activeProvider: 'none' });

  const [welcomeScreen, setWelcomeScreen] = useState(true);
  const [activeCat, setActiveCat] = useState('all');
  const [kioskMode, setKioskMode] = useState('menu'); // menu | meal-builder
  const [orderType, setOrderType] = useState('dine-in');
  const [selectedTableId, setSelectedTableId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash at Counter');
  const [customerName, setCustomerName] = useState('');
  const [cart, setCart] = useState([]);
  const [customizerProduct, setCustomizerProduct] = useState(null);

  const [mealSelection, setMealSelection] = useState({ mainId: '', sideId: '', drinkId: '', dessertId: '' });
  const [submitting, setSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState(null);
  const [resetCountdown, setResetCountdown] = useState(0);

  const idleTimerRef = useRef(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await API.get('/ops/kiosk/catalog');
      setKioskSettings(data.kioskSettings || {});
      setRestaurant(data.restaurant || { name: 'ASIA CAFE', taxPercent: 15 });
      setCategories(data.categories || []);
      setProducts(data.products || []);
      setTables(data.tables || []);
      setMealDeals(data.mealDeals || { mains: [], sides: [], drinks: [], desserts: [] });
      setPaymentConfig(data.paymentConfig || { anyOnlineConfigured: false, activeProvider: 'none' });
      if (data.kioskSettings?.allowDineIn === false && data.kioskSettings?.allowTakeaway !== false) {
        setOrderType('pickup');
      }
      if (data.tables?.length) {
        const freeTable = data.tables.find((t) => t.status === 'available') || data.tables[0];
        setSelectedTableId(freeTable._id);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load Kiosk catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const resetKioskSession = useCallback(() => {
    setCart([]);
    setCompletedOrder(null);
    setCustomerName('');
    setMealSelection({ mainId: '', sideId: '', drinkId: '', dessertId: '' });
    setActiveCat('all');
    setKioskMode('menu');
    setWelcomeScreen(true);
    loadCatalog();
  }, [loadCatalog]);

  // Inactivity timer resets kiosk cleanly when customer walks away mid-order
  const bumpIdleTimer = useCallback(() => {
    if (welcomeScreen || completedOrder) return;
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    const ms = Math.max(15, Number(kioskSettings?.idleTimeoutSeconds) || 90) * 1000;
    idleTimerRef.current = setTimeout(() => {
      resetKioskSession();
    }, ms);
  }, [welcomeScreen, completedOrder, kioskSettings?.idleTimeoutSeconds, resetKioskSession]);

  useEffect(() => {
    bumpIdleTimer();
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, [bumpIdleTimer, cart, activeCat, kioskMode, orderType]);

  // Auto-reset countdown on Order Completion Screen
  useEffect(() => {
    if (!completedOrder) return undefined;
    const secs = Math.max(5, Number(kioskSettings?.autoResetSeconds) || 12);
    setResetCountdown(secs);
    const iv = setInterval(() => {
      setResetCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(iv);
          resetKioskSession();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [completedOrder, kioskSettings?.autoResetSeconds, resetKioskSession]);

  const handleAddItem = (product, qty = 1, custom = null, customUnitPrice = null) => {
    bumpIdleTimer();
    const base =
      product.discountPrice && product.discountPrice > 0 && product.discountPrice < product.price
        ? Number(product.discountPrice)
        : Number(product.price);
    const unitPrice = customUnitPrice !== null ? Number(customUnitPrice) : base;
    const key = custom
      ? `${product._id}-${custom.size}-${custom.drinkChoice}-${(custom.addOns || []).map((a) => a.name).join(',')}-${custom.spiceChoice}-${Date.now()}`
      : `${product._id}-default`;

    setCart((prev) => {
      if (!custom) {
        const idx = prev.findIndex((i) => i.key === key);
        if (idx > -1) {
          const next = [...prev];
          next[idx] = { ...next[idx], quantity: next[idx].quantity + qty };
          return next;
        }
      }
      return [
        ...prev,
        {
          key,
          product: product._id,
          name: product.name,
          image: product.image,
          unitPrice,
          quantity: qty,
          size: custom?.size || 'Regular',
          drinkChoice: custom?.drinkChoice || '',
          spiceChoice: custom?.spiceChoice || '',
          addOns: custom?.addOns || [],
          removedIngredients: custom?.removedIngredients || [],
          specialInstructions: custom?.specialInstructions || ''
        }
      ];
    });
  };

  const handleAddMealBundleToCart = () => {
    const selectedIds = Object.values(mealSelection).filter(Boolean);
    if (selectedIds.length === 0) return toast.error('Tap dishes to assemble your meal deal');
    const allPool = [...mealDeals.mains, ...mealDeals.sides, ...mealDeals.drinks, ...mealDeals.desserts];
    let added = 0;
    for (const id of selectedIds) {
      const prod = allPool.find((p) => p._id === id);
      if (prod) {
        handleAddItem(prod, 1);
        added += 1;
      }
    }
    if (added > 0) {
      toast.success(`Added ${added} Meal Builder items to Kiosk Tray!`);
      setMealSelection({ mainId: '', sideId: '', drinkId: '', dessertId: '' });
    }
  };

  const updateCartQty = (key, delta) => {
    bumpIdleTimer();
    setCart((prev) =>
      prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i)).filter((i) => i.quantity > 0)
    );
  };

  const removeCartItem = (key) => {
    bumpIdleTimer();
    setCart((prev) => prev.filter((i) => i.key !== key));
  };

  const subtotal = cart.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0);
  const tax = Math.round(subtotal * ((restaurant.taxPercent ?? 15) / 100));
  const total = subtotal + tax;

  const handleCheckoutKiosk = async () => {
    if (cart.length === 0) return;
    if (orderType === 'dine-in' && kioskSettings.requireTableForDineIn && !selectedTableId) {
      return toast.error('Please select a dining table for Dine-In');
    }
    setSubmitting(true);
    try {
      const { data } = await API.post('/ops/kiosk/orders', {
        orderType,
        tableId: orderType === 'dine-in' ? selectedTableId : null,
        customerName: customerName.trim() || 'Kiosk Guest',
        paymentMethod,
        orderItems: cart.map((i) => ({
          product: i.product,
          quantity: i.quantity,
          size: i.size,
          drinkChoice: i.drinkChoice,
          spiceChoice: i.spiceChoice,
          addOns: i.addOns,
          removedIngredients: i.removedIngredients,
          specialInstructions: i.specialInstructions
        }))
      });

      if (paymentMethod === 'Online Payment' && paymentConfig.anyOnlineConfigured && data.order?._id) {
        const payRes = await API.post('/payments/initiate', {
          orderId: data.order._id,
          provider: paymentConfig.activeProvider !== 'none' ? paymentConfig.activeProvider : 'safepay',
          returnUrl: `${window.location.origin}/order-confirmation/${data.order.orderNumber}`
        });
        if (payRes.data?.paymentUrl) {
          window.location.href = payRes.data.paymentUrl;
          return;
        }
      }

      setCompletedOrder({ ...data.order, kioskToken: data.kioskToken });
      setCart([]);
      toast.success(`Token ${data.kioskToken} sent to Kitchen Display!`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to submit kiosk order');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredProducts =
    activeCat === 'all' ? products : products.filter((p) => p.category?.slug === activeCat);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0F172A] text-white flex flex-col items-center justify-center gap-4">
        <div className="w-14 h-14 border-4 border-[#F59E0B] border-t-transparent rounded-full animate-spin" />
        <p className="font-bold text-lg">Loading ASIA CAFE Touch Kiosk...</p>
      </div>
    );
  }

  if (error || kioskSettings.enabled === false) {
    return (
      <div className="min-h-screen bg-[#0F172A] text-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <MonitorSmartphone className="w-16 h-16 text-[#F59E0B]" />
        <h1 className="font-heading font-black text-3xl">Kiosk Temporarily Unavailable</h1>
        <p className="text-slate-300 max-w-md text-sm">
          {error || 'Self-service kiosk ordering has been disabled by the restaurant administrator.'}
        </p>
        <Link to="/" className="bg-[#DC2626] px-6 py-3.5 rounded-2xl font-black text-sm">
          Return to Storefront
        </Link>
      </div>
    );
  }

  // WELCOME TOUCH OVERLAY
  if (welcomeScreen && !completedOrder) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-amber-50 dark:from-[#0F172A] dark:via-slate-900 dark:to-[#7F1D1D] text-[#0F172A] dark:text-white flex flex-col items-center justify-center p-6 text-center select-none transition-colors relative">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle Light or Dark mode"
          className="absolute top-5 right-5 p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-[#F59E0B] shadow-sm"
        >
          {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
        <div className="max-w-2xl space-y-8">
          <div className="inline-flex items-center gap-2 bg-[#F59E0B] text-[#0F172A] px-5 py-2 rounded-full text-sm font-black uppercase tracking-widest">
            <Sparkles className="w-4 h-4" /> Self-Service Touch Kiosk
          </div>
          <h1 className="font-heading font-black text-4xl sm:text-6xl leading-tight">
            {kioskSettings.welcomeTitle}
          </h1>
          <p className="text-slate-600 dark:text-slate-300 text-base sm:text-xl max-w-xl mx-auto">
            {kioskSettings.welcomeSubtitle}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            {kioskSettings.allowDineIn !== false && (
              <button
                type="button"
                onClick={() => {
                  setOrderType('dine-in');
                  setWelcomeScreen(false);
                }}
                className="bg-[#DC2626] hover:bg-red-700 text-white active:scale-95 transition-all rounded-3xl p-8 text-center shadow-2xl border-2 border-red-400/30 space-y-2"
              >
                <Utensils className="w-10 h-10 mx-auto text-[#F59E0B]" />
                <span className="block font-heading font-black text-2xl">Dine-In</span>
                <span className="block text-xs text-red-100">Pick your table & eat fresh here</span>
              </button>
            )}
            {kioskSettings.allowTakeaway !== false && (
              <button
                type="button"
                onClick={() => {
                  setOrderType('pickup');
                  setWelcomeScreen(false);
                }}
                className="bg-white text-[#0F172A] hover:bg-[#F59E0B] active:scale-95 transition-all rounded-3xl p-8 text-center shadow-2xl border border-slate-200 dark:border-transparent space-y-2"
              >
                <ShoppingBag className="w-10 h-10 mx-auto text-[#DC2626]" />
                <span className="block font-heading font-black text-2xl">Takeaway</span>
                <span className="block text-xs text-slate-600 font-bold">Grab your token & pick up fast</span>
              </button>
            )}
          </div>

          <Link to="/" className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 hover:text-[#DC2626] dark:hover:text-white pt-4">
            <ArrowLeft className="w-4 h-4" /> Exit Kiosk Mode
          </Link>
        </div>
      </div>
    );
  }

  // ORDER COMPLETION & TOKEN RECEIPT SCREEN
  if (completedOrder) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] text-[#0F172A] dark:text-white flex items-center justify-center p-4 sm:p-8">
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl max-w-lg w-full p-8 shadow-2xl space-y-6 text-center">
          <div className="no-print space-y-2">
            <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto" />
            <p className="text-xs font-black uppercase tracking-widest text-emerald-600">Order Sent to Kitchen!</p>
            <div className="bg-[#0F172A] text-white rounded-3xl py-5 px-6 inline-block mx-auto">
              <span className="text-[11px] uppercase tracking-widest text-slate-400 block">Your Order Token</span>
              <span className="font-mono font-black text-5xl text-[#F59E0B]">{completedOrder.kioskToken}</span>
            </div>
            <p className="text-xs text-slate-500">
              Ref: <strong>#{completedOrder.orderNumber}</strong> •{' '}
              {completedOrder.orderType === 'dine-in'
                ? `Table ${completedOrder.tableNumber}`
                : 'Self-Pickup Counter'}
            </p>
          </div>

          {/* Printable Customer Receipt Body */}
          <div className="text-left border-y border-dashed border-slate-300 dark:border-slate-600 py-4 space-y-2 text-xs">
            <p className="font-black text-center text-sm">{restaurant.name} — KIOSK RECEIPT</p>
            <p className="text-center text-slate-500">Token {completedOrder.kioskToken} • #{completedOrder.orderNumber}</p>
            {completedOrder.orderItems?.map((it, i) => (
              <div key={i} className="flex justify-between">
                <span>{it.quantity}x {it.name} ({it.size})</span>
                <span className="font-bold">{formatPKR(it.itemTotal)}</span>
              </div>
            ))}
            <div className="border-t border-slate-200 dark:border-slate-700 pt-2 flex justify-between text-slate-500">
              <span>Tax ({restaurant.taxPercent ?? 15}%)</span>
              <span>{formatPKR(completedOrder.taxPrice)}</span>
            </div>
            <div className="flex justify-between text-base font-black">
              <span>Total ({completedOrder.paymentMethod})</span>
              <span className="text-[#DC2626] dark:text-[#F59E0B]">{formatPKR(completedOrder.totalPrice)}</span>
            </div>
          </div>

          <div className="no-print space-y-3">
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 bg-[#0F172A] text-white py-4 rounded-2xl font-black text-sm inline-flex items-center justify-center gap-2"
              >
                <Printer className="w-5 h-5" /> Print Receipt
              </button>
              <button
                type="button"
                onClick={resetKioskSession}
                className="flex-1 bg-[#DC2626] text-white py-4 rounded-2xl font-black text-sm inline-flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-5 h-5" /> Start New Order
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Screen auto-resets in <strong>{resetCountdown}s</strong>...
            </p>
          </div>
        </div>
      </div>
    );
  }

  // MAIN TOUCHSCREEN ORDERING INTERFACE
  return (
    <div
      onClick={bumpIdleTimer}
      className="min-h-screen bg-slate-100 dark:bg-[#0F172A] text-[#0F172A] dark:text-white flex flex-col"
    >
      {/* Top Kiosk Bar */}
      <header className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-white border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={resetKioskSession}
            className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-3.5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" /> Start Over
          </button>
          <div>
            <span className="font-heading font-black text-xl">
              ASIA <span className="text-[#DC2626] dark:text-[#F59E0B]">CAFE</span> KIOSK
            </span>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {orderType === 'dine-in' ? 'Dine-In Mode' : 'Takeaway Mode'} • Touch any dish to customize
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setKioskMode('menu')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black ${
              kioskMode === 'menu'
                ? 'bg-[#DC2626] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            All 16 Categories
          </button>
          <button
            type="button"
            onClick={() => setKioskMode('meal-builder')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black inline-flex items-center gap-1.5 ${
              kioskMode === 'meal-builder'
                ? 'bg-[#F59E0B] text-[#0F172A]'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" /> Meal Builder
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle Light or Dark mode"
            className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-[#F59E0B]"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Link to="/" className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300">
            Exit
          </Link>
        </div>
      </header>

      <div className="flex-1 max-w-[1600px] w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT / CENTER CATALOG */}
        <div className="lg:col-span-8 space-y-5">
          {kioskMode === 'menu' ? (
            <>
              {/* 16 Touchscreen Category Pills */}
              <div className="flex gap-2 overflow-x-auto pb-2">
                <button
                  type="button"
                  onClick={() => setActiveCat('all')}
                  className={`px-5 py-3 rounded-2xl text-xs font-black whitespace-nowrap shrink-0 min-h-[48px] ${
                    activeCat === 'all'
                      ? 'bg-[#DC2626] text-white shadow-md'
                      : 'bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  All Dishes ({products.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat._id}
                    type="button"
                    onClick={() => setActiveCat(cat.slug)}
                    className={`px-4 py-2.5 rounded-2xl text-xs font-black whitespace-nowrap shrink-0 min-h-[48px] inline-flex items-center gap-2 ${
                      activeCat === cat.slug
                        ? 'bg-[#DC2626] text-white shadow-md'
                        : 'bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <img src={cat.image} alt={cat.name} className="w-7 h-7 rounded-lg object-cover" />
                    {cat.name}
                  </button>
                ))}
              </div>

              {/* Touchscreen Product Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredProducts.map((prod) => {
                  const price = prod.discountPrice > 0 ? prod.discountPrice : prod.price;
                  return (
                    <div
                      key={prod._id}
                      className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl overflow-hidden shadow-sm flex flex-col"
                    >
                      <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <img
                          src={prod.image}
                          alt={prod.name}
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = '/images/menu/classic-smoky-bbq-beef-burger.jpg';
                          }}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-sm line-clamp-2 leading-snug">{prod.name}</h3>
                          <p className="font-black text-base text-[#DC2626] dark:text-[#F59E0B] mt-1">
                            {formatPKR(price)}
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setCustomizerProduct(prod)}
                            className="py-2.5 px-2 rounded-xl border border-slate-200 dark:border-slate-700 text-[11px] font-bold inline-flex items-center justify-center gap-1"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" /> Customize
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleAddItem(prod, 1);
                              toast.success(`${prod.name} added!`);
                            }}
                            className="py-2.5 px-2 rounded-xl bg-[#DC2626] text-white text-[11px] font-black inline-flex items-center justify-center gap-1"
                          >
                            <Plus className="w-4 h-4" /> Add
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            /* Kiosk Built-in Meal Builder */
            <div className="space-y-6">
              {[
                { key: 'mainId', title: '1. Choose Main Dish', items: mealDeals.mains },
                { key: 'sideId', title: '2. Choose Fries or Snack', items: mealDeals.sides },
                { key: 'drinkId', title: '3. Choose Beverage', items: mealDeals.drinks },
                { key: 'dessertId', title: '4. Choose Dessert / Ice Cream', items: mealDeals.desserts }
              ].map((slot) => (
                <div
                  key={slot.key}
                  className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-5 space-y-3"
                >
                  <h2 className="font-heading font-black text-base">{slot.title}</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {slot.items.slice(0, 8).map((item) => {
                      const active = mealSelection[slot.key] === item._id;
                      return (
                        <button
                          key={item._id}
                          type="button"
                          onClick={() =>
                            setMealSelection((prev) => ({ ...prev, [slot.key]: active ? '' : item._id }))
                          }
                          className={`p-2.5 rounded-2xl border text-left transition-all ${
                            active
                              ? 'border-[#DC2626] ring-2 ring-[#DC2626]/30 bg-red-50/40 dark:bg-red-950/20'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <div className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 mb-2">
                            <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                          </div>
                          <p className="font-bold text-xs line-clamp-1">{item.name}</p>
                          <p className="font-black text-xs text-[#DC2626] dark:text-[#F59E0B]">
                            {formatPKR(item.discountPrice > 0 ? item.discountPrice : item.price)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={handleAddMealBundleToCart}
                className="w-full bg-[#F59E0B] text-[#0F172A] py-4 rounded-2xl font-black text-sm shadow-lg"
              >
                Add Built Meal Selections to Tray
              </button>
            </div>
          )}
        </div>

        {/* RIGHT KIOSK ORDER TRAY & CHECKOUT */}
        <div className="lg:col-span-4">
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-5 space-y-4 sticky top-20 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="font-heading font-black text-lg">Your Kiosk Order</h2>
              <span className="bg-[#DC2626] text-white text-xs font-black px-3 py-1 rounded-full">
                {cart.reduce((s, i) => s + i.quantity, 0)} Items
              </span>
            </div>

            {/* Dine-in / Takeaway Toggle */}
            <div className="grid grid-cols-2 gap-2">
              {kioskSettings.allowDineIn !== false && (
                <button
                  type="button"
                  onClick={() => setOrderType('dine-in')}
                  className={`py-3 rounded-xl text-xs font-black ${
                    orderType === 'dine-in' ? 'bg-[#0F172A] text-white dark:bg-[#DC2626]' : 'bg-slate-100 dark:bg-slate-800'
                  }`}
                >
                  Dine-In
                </button>
              )}
              {kioskSettings.allowTakeaway !== false && (
                <button
                  type="button"
                  onClick={() => setOrderType('pickup')}
                  className={`py-3 rounded-xl text-xs font-black ${
                    orderType === 'pickup' ? 'bg-[#0F172A] text-white dark:bg-[#DC2626]' : 'bg-slate-100 dark:bg-slate-800'
                  }`}
                >
                  Takeaway
                </button>
              )}
            </div>

            {orderType === 'dine-in' && (
              <div>
                <label className="text-xs font-bold block mb-1">Select Dining Table</label>
                <select
                  value={selectedTableId}
                  onChange={(e) => setSelectedTableId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                >
                  <option value="">-- Choose Table --</option>
                  {tables.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.tableNumber} — {t.section} ({t.capacity} seats • {t.status})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Your Name for Token Callout (Optional)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
            />

            {/* Items */}
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {cart.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">Tap Add on dishes to start building your order</p>
              ) : (
                cart.map((item) => (
                  <div key={item.key} className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold truncate">{item.name}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {item.size}
                        {item.spiceChoice ? ` • ${item.spiceChoice}` : ''}
                        {item.addOns?.length ? ` • +${item.addOns.length} add-on` : ''}
                      </p>
                      <p className="font-black text-[#DC2626] dark:text-[#F59E0B]">{formatPKR(item.unitPrice * item.quantity)}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.key, -1)}
                        className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-black w-5 text-center">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.key, 1)}
                        className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeCartItem(item.key)}
                        className="p-1.5 text-red-500"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Payment Selection */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold block">Payment Method</label>
              <div className="grid grid-cols-2 gap-2">
                {kioskSettings.allowCashAtCounter !== false && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Cash at Counter')}
                    className={`p-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 ${
                      paymentMethod === 'Cash at Counter'
                        ? 'border-[#DC2626] bg-red-50/40 dark:bg-red-950/30 text-[#DC2626]'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Banknote className="w-4 h-4" /> Cash at Counter
                  </button>
                )}
                {kioskSettings.allowOnlinePayment !== false && paymentConfig.anyOnlineConfigured && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Online Payment')}
                    className={`p-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 ${
                      paymentMethod === 'Online Payment'
                        ? 'border-[#DC2626] bg-red-50/40 dark:bg-red-950/30 text-[#DC2626]'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" /> Pay Online
                  </button>
                )}
              </div>
              {kioskSettings.allowOnlinePayment !== false && !paymentConfig.anyOnlineConfigured && (
                <p className="text-[11px] text-slate-400">Online gateways not configured — Cash at Counter active.</p>
              )}
            </div>

            {/* Totals */}
            <div className="text-xs space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex justify-between">
                <span className="text-slate-500">Subtotal</span>
                <span className="font-bold">{formatPKR(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tax ({restaurant.taxPercent ?? 15}%)</span>
                <span className="font-bold">{formatPKR(tax)}</span>
              </div>
              <div className="flex justify-between text-base font-black pt-1">
                <span>Total Payable</span>
                <span className="text-[#DC2626] dark:text-[#F59E0B]">{formatPKR(total)}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={submitting || cart.length === 0}
              onClick={handleCheckoutKiosk}
              className="w-full bg-[#DC2626] hover:bg-red-700 disabled:opacity-50 text-white py-4 rounded-2xl font-black text-sm shadow-lg"
            >
              {submitting ? 'Sending to Kitchen...' : `Place Kiosk Order (${formatPKR(total)})`}
            </button>
          </div>
        </div>
      </div>

      <FoodCustomizerModal
        product={customizerProduct}
        isOpen={Boolean(customizerProduct)}
        onClose={() => setCustomizerProduct(null)}
        onAddCustomItem={(prod, qty, custom, unitPrice) => handleAddItem(prod, qty, custom, unitPrice)}
      />
    </div>
  );
};

export default Kiosk;
