import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Sparkles,
  Check,
  ShoppingBag,
  ArrowRight,
  Flame,
  Search,
  SlidersHorizontal,
  X
} from 'lucide-react';
import API from '../api/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatPKR } from '../utils/currency';

const MEAL_SIZES = ['Regular', 'Medium', 'Large'];
const SPICE_LEVELS = ['None', 'Mild', 'Medium', 'Hot', 'Extra Hot'];

const findMatchingSize = (sizes = [], mealSize = 'Regular') => {
  if (!Array.isArray(sizes) || sizes.length === 0) return null;
  if (mealSize === 'Regular') return sizes[0];
  const kw = mealSize.toLowerCase();
  const matched = sizes.find((s) => {
    const n = s.name.toLowerCase();
    if (kw === 'medium') return n.includes('medium') || n.includes('double') || n.includes('12"');
    if (kw === 'large') {
      return (
        n.includes('large') ||
        n.includes('jumbo') ||
        n.includes('triple') ||
        n.includes('14"') ||
        n.includes('bucket') ||
        n.includes('monster')
      );
    }
    return n.includes(kw);
  });
  return matched || sizes[0];
};

const classifySlotForProduct = (product) => {
  const slug = product?.category?.slug || '';
  if (['french-fries', 'snacks'].includes(slug)) return 'sideId';
  if (['cold-drinks', 'fresh-juices', 'coffee-and-tea'].includes(slug)) return 'drinkId';
  if (['desserts', 'ice-cream'].includes(slug)) return 'dessertId';
  return 'mainId';
};

const MealBuilder = () => {
  const { cartItems, addMealComboToCart, setCartDrawerOpen } = useCart();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editComboId = searchParams.get('editCombo');

  const [options, setOptions] = useState({ mains: [], sides: [], drinks: [], desserts: [] });
  const [mealSize, setMealSize] = useState('Regular');
  const [selected, setSelected] = useState({ mainId: '', sideId: '', drinkId: '', dessertId: '' });
  const [customizations, setCustomizations] = useState({
    mainId: { size: '', addOns: [], removedIngredients: [], spiceChoice: 'Mild', specialInstructions: '' },
    sideId: { size: '', addOns: [], removedIngredients: [], spiceChoice: 'Mild', specialInstructions: '' },
    drinkId: { size: '', addOns: [], removedIngredients: [], spiceChoice: 'None', specialInstructions: '' },
    dessertId: { size: '', addOns: [], removedIngredients: [], spiceChoice: 'None', specialInstructions: '' }
  });
  const [slotSearch, setSlotSearch] = useState({ mainId: '', sideId: '', drinkId: '', dessertId: '' });
  const [mainCatFilter, setMainCatFilter] = useState('all');
  const [expandedSlotCustomizer, setExpandedSlotCustomizer] = useState('mainId');
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [guestModalOpen, setGuestModalOpen] = useState(false);
  const [guestInfo, setGuestInfo] = useState({ name: '', phone: '', email: '' });
  const [comboLoadedFromEdit, setComboLoadedFromEdit] = useState('');

  useEffect(() => {
    API.get('/meal-deals/options')
      .then((res) => setOptions(res.data?.slots || { mains: [], sides: [], drinks: [], desserts: [] }))
      .catch(() => toast.error('Unable to load meal builder catalog'))
      .finally(() => setLoading(false));
  }, [toast]);

  const allSlotItems = useMemo(
    () => [...options.mains, ...options.sides, ...options.drinks, ...options.desserts],
    [options]
  );

  // Hydrate when editing an existing Meal Combo from Cart
  useEffect(() => {
    if (!editComboId || loading || allSlotItems.length === 0 || comboLoadedFromEdit === editComboId) return;
    const comboCartItems = cartItems.filter((c) => c.comboGroupId === editComboId);
    if (comboCartItems.length === 0) return;

    const nextSelected = { mainId: '', sideId: '', drinkId: '', dessertId: '' };
    const nextCustom = { ...customizations };

    for (const ci of comboCartItems) {
      const matchedProduct = allSlotItems.find((p) => p._id === ci.product);
      if (!matchedProduct) continue;
      const slotKey = classifySlotForProduct(matchedProduct);
      nextSelected[slotKey] = matchedProduct._id;
      nextCustom[slotKey] = {
        size: ci.size || matchedProduct.customizationOptions?.sizes?.[0]?.name || 'Regular',
        addOns: ci.addOns || [],
        removedIngredients: ci.removedIngredients || [],
        spiceChoice: ci.spiceChoice || matchedProduct.spiceLevel || 'Mild',
        specialInstructions: ci.specialInstructions || ''
      };
    }

    setSelected(nextSelected);
    setCustomizations(nextCustom);
    setComboLoadedFromEdit(editComboId);
    toast.info('Loaded your Meal Combo for editing');
  }, [editComboId, loading, allSlotItems, cartItems, comboLoadedFromEdit, toast]);

  const mainCategories = useMemo(() => {
    const map = new Map();
    for (const p of options.mains) {
      if (p.category?.slug && !map.has(p.category.slug)) {
        map.set(p.category.slug, p.category.name);
      }
    }
    return Array.from(map.entries()).map(([slug, name]) => ({ slug, name }));
  }, [options.mains]);

  const slotDefs = [
    { key: 'mainId', label: '1. Pick Your Main Dish (Burger, Pizza, BBQ, Pasta & More)', items: options.mains },
    { key: 'sideId', label: '2. Add Crispy Fries or Snack', items: options.sides },
    { key: 'drinkId', label: '3. Choose Chilled Drink or Shake', items: options.drinks },
    { key: 'dessertId', label: '4. Finish With Dessert or Ice Cream', items: options.desserts }
  ];

  const chosenEntries = slotDefs
    .map((s) => {
      const prod = s.items.find((p) => p._id === selected[s.key]);
      if (!prod) return null;
      const cust = customizations[s.key] || {};
      const matchedSize =
        (prod.customizationOptions?.sizes || []).find((sz) => sz.name === cust.size) ||
        findMatchingSize(prod.customizationOptions?.sizes, mealSize);
      return {
        slotKey: s.key,
        product: prod,
        customization: {
          size: matchedSize?.name || cust.size || mealSize,
          sizeExtra: Number(matchedSize?.extraPrice || 0),
          addOns: cust.addOns || [],
          removedIngredients: cust.removedIngredients || [],
          spiceChoice: cust.spiceChoice || prod.spiceLevel || 'Mild',
          specialInstructions: cust.specialInstructions || ''
        }
      };
    })
    .filter(Boolean);

  const buildApiPayload = () => {
    const slotDetails = {};
    for (const entry of chosenEntries) {
      slotDetails[entry.slotKey] = {
        productId: entry.product._id,
        size: entry.customization.size,
        addOns: entry.customization.addOns,
        removedIngredients: entry.customization.removedIngredients,
        spiceChoice: entry.customization.spiceChoice,
        specialInstructions: entry.customization.specialInstructions
      };
    }
    return { slots: selected, slotDetails, mealSize, quantity: 1 };
  };

  useEffect(() => {
    const chosenIds = Object.values(selected).filter(Boolean);
    if (chosenIds.length === 0) {
      setQuote(null);
      return;
    }
    let active = true;
    API.post('/meal-deals/calculate', buildApiPayload())
      .then((res) => {
        if (active) setQuote(res.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selected, customizations, mealSize]);

  const handleSelectProduct = (slotKey, prod) => {
    const isSame = selected[slotKey] === prod._id;
    setSelected((prev) => ({ ...prev, [slotKey]: isSame ? '' : prod._id }));
    if (!isSame) {
      const defSize = findMatchingSize(prod.customizationOptions?.sizes, mealSize);
      setCustomizations((prev) => ({
        ...prev,
        [slotKey]: {
          size: defSize?.name || 'Regular',
          addOns: [],
          removedIngredients: [],
          spiceChoice: prod.spiceLevel || 'Mild',
          specialInstructions: ''
        }
      }));
      setExpandedSlotCustomizer(slotKey);
    }
  };

  const handleGlobalMealSizeChange = (newSize) => {
    setMealSize(newSize);
    setCustomizations((prev) => {
      const updated = { ...prev };
      for (const s of slotDefs) {
        const prod = s.items.find((p) => p._id === selected[s.key]);
        if (prod) {
          const matched = findMatchingSize(prod.customizationOptions?.sizes, newSize);
          updated[s.key] = { ...updated[s.key], size: matched?.name || newSize };
        }
      }
      return updated;
    });
  };

  const toggleSlotAddOn = (slotKey, addOn) => {
    setCustomizations((prev) => {
      const curr = prev[slotKey]?.addOns || [];
      const exists = curr.some((a) => a.name === addOn.name);
      return {
        ...prev,
        [slotKey]: {
          ...prev[slotKey],
          addOns: exists ? curr.filter((a) => a.name !== addOn.name) : [...curr, addOn]
        }
      };
    });
  };

  const toggleSlotRemovedIngredient = (slotKey, ing) => {
    setCustomizations((prev) => {
      const curr = prev[slotKey]?.removedIngredients || [];
      const exists = curr.includes(ing);
      return {
        ...prev,
        [slotKey]: {
          ...prev[slotKey],
          removedIngredients: exists ? curr.filter((i) => i !== ing) : [...curr, ing]
        }
      };
    });
  };

  const handleAddComboToCart = () => {
    if (chosenEntries.length === 0) return;
    const isEditing = Boolean(editComboId && cartItems.some((c) => c.comboGroupId === editComboId));
    addMealComboToCart(
      chosenEntries.map((e) => ({
        product: e.product,
        quantity: 1,
        customization: {
          ...e.customization,
          specialInstructions: e.customization.specialInstructions || 'Custom Meal Deal Builder'
        }
      })),
      isEditing ? editComboId : null
    );
    toast.success(
      isEditing
        ? 'Updated your customized Meal Deal combo in cart!'
        : `Added ${chosenEntries.length}-item customized combo to cart!`
    );
    if (isEditing) {
      navigate('/cart');
    } else {
      setCartDrawerOpen(true);
    }
  };

  const submitInstantComboOrder = async (customerInfo) => {
    setSubmitting(true);
    try {
      const { data } = await API.post('/meal-deals/order', {
        ...buildApiPayload(),
        orderType: 'pickup',
        customerInfo
      });
      toast.success(`Meal Deal Order #${data.order.orderNumber} placed with ${quote?.discountPercent || 0}% combo savings!`);
      navigate(`/order-confirmation/${data.order.orderNumber}`, { state: { order: data.order } });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to place combo order');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInstantComboOrder = () => {
    if (chosenEntries.length === 0) return;
    if (!user) {
      setGuestModalOpen(true);
      return;
    }
    submitInstantComboOrder({
      name: user.name,
      phone: user.phone || '03000000000',
      email: user.email
    });
  };

  const isEditingExisting = Boolean(editComboId && cartItems.some((c) => c.comboGroupId === editComboId));

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] py-8 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Hero Header */}
        <div className="bg-gradient-to-r from-[#0F172A] to-[#1E293B] text-white rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-slate-800">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest bg-[#DC2626] px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" /> {isEditingExisting ? 'Editing Meal Combo' : 'Custom Meal Deal Builder'}
            </span>
            <h1 className="font-heading font-black text-2xl sm:text-4xl">
              Build Your Own Combo &amp; Save Up to 15%
            </h1>
            <p className="text-xs text-slate-300">
              2 items = 8% OFF • 3 items = 12% OFF • 4-course feast = 15% OFF • Customize sizes, extra toppings &amp; spice levels (server-verified in PKR)
            </p>
          </div>

          {quote && (
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 text-right shrink-0 w-full md:w-auto">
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

        {/* Step 0: Meal Size Bar */}
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Select Overall Meal Size
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Applies matching portion sizes across your chosen dishes (or customize each dish individually below)
            </p>
          </div>
          <div className="inline-flex gap-2 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            {MEAL_SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => handleGlobalMealSizeChange(sz)}
                className={`px-4 py-2 rounded-lg text-xs font-black transition-all ${
                  mealSize === sz
                    ? 'bg-[#DC2626] text-white shadow'
                    : 'text-slate-700 dark:text-slate-300 hover:text-[#DC2626]'
                }`}
              >
                {sz} Meal
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="h-64 rounded-3xl bg-white dark:bg-[#1E293B] animate-pulse" />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Slots */}
            <div className="lg:col-span-8 space-y-6">
              {slotDefs.map((slot) => {
                const searchVal = (slotSearch[slot.key] || '').toLowerCase().trim();
                const filteredItems = slot.items.filter((it) => {
                  const matchesSearch = !searchVal || it.name.toLowerCase().includes(searchVal);
                  const matchesCat =
                    slot.key !== 'mainId' ||
                    mainCatFilter === 'all' ||
                    it.category?.slug === mainCatFilter;
                  return matchesSearch && matchesCat;
                });

                const selectedProd = slot.items.find((p) => p._id === selected[slot.key]);
                const slotCustom = customizations[slot.key] || {};

                return (
                  <div
                    key={slot.key}
                    className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <h2 className="font-heading font-black text-base sm:text-lg text-[#0F172A] dark:text-white">
                        {slot.label}
                      </h2>
                      <div className="relative w-full sm:w-56">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={slotSearch[slot.key] || ''}
                          onChange={(e) => setSlotSearch((p) => ({ ...p, [slot.key]: e.target.value }))}
                          placeholder="Filter items..."
                          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl pl-8 pr-3 py-1.5 text-xs"
                        />
                      </div>
                    </div>

                    {slot.key === 'mainId' && mainCategories.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setMainCatFilter('all')}
                          className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all ${
                            mainCatFilter === 'all'
                              ? 'bg-[#DC2626] text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          All Mains
                        </button>
                        {mainCategories.map((mc) => (
                          <button
                            key={mc.slug}
                            type="button"
                            onClick={() => setMainCatFilter(mc.slug)}
                            className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all ${
                              mainCatFilter === mc.slug
                                ? 'bg-[#DC2626] text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {mc.name}
                          </button>
                        ))}
                      </div>
                    )}

                    {filteredItems.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">No matching dishes in this slot.</p>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-h-80 overflow-y-auto pr-1">
                        {filteredItems.map((item) => {
                          const active = selected[slot.key] === item._id;
                          const price = item.discountPrice > 0 ? item.discountPrice : item.price;
                          return (
                            <button
                              key={item._id}
                              type="button"
                              onClick={() => handleSelectProduct(slot.key, item)}
                              className={`text-left rounded-2xl border p-2.5 transition-all relative ${
                                active
                                  ? 'border-[#DC2626] ring-2 ring-[#DC2626]/25 bg-red-50/40 dark:bg-red-950/20'
                                  : 'border-slate-200 dark:border-slate-700 hover:border-[#F59E0B]'
                              }`}
                            >
                              {active && (
                                <span className="absolute top-2 right-2 z-10 w-5 h-5 rounded-full bg-[#DC2626] text-white flex items-center justify-center">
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
                              <p className="font-bold text-xs line-clamp-1 text-[#0F172A] dark:text-white">{item.name}</p>
                              <p className="font-black text-xs text-[#DC2626] dark:text-[#F59E0B]">{formatPKR(price)}</p>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Per-Slot Customization Panel */}
                    {selectedProd && (
                      <div className="mt-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-3">
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSlotCustomizer(expandedSlotCustomizer === slot.key ? '' : slot.key)
                            }
                            className="inline-flex items-center gap-1.5 text-xs font-black text-[#DC2626] dark:text-[#F59E0B]"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            Customize &ldquo;{selectedProd.name}&rdquo; (Size, Toppings &amp; Spice)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSelectProduct(slot.key, selectedProd)}
                            className="text-[11px] font-bold text-slate-500 hover:text-[#DC2626] inline-flex items-center gap-1"
                          >
                            <X className="w-3 h-3" /> Remove Dish
                          </button>
                        </div>

                        {expandedSlotCustomizer === slot.key && (
                          <div className="space-y-3 pt-1">
                            {/* Dish Sizes */}
                            {selectedProd.customizationOptions?.sizes?.length > 0 && (
                              <div>
                                <p className="text-[11px] font-bold text-slate-500 mb-1.5">Portion / Size</p>
                                <div className="flex flex-wrap gap-2">
                                  {selectedProd.customizationOptions.sizes.map((sz) => (
                                    <button
                                      key={sz.name}
                                      type="button"
                                      onClick={() =>
                                        setCustomizations((p) => ({
                                          ...p,
                                          [slot.key]: { ...p[slot.key], size: sz.name }
                                        }))
                                      }
                                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                                        slotCustom.size === sz.name
                                          ? 'bg-[#DC2626] border-[#DC2626] text-white'
                                          : 'bg-white dark:bg-[#1E293B] border-slate-200 dark:border-slate-700'
                                      }`}
                                    >
                                      {sz.name}
                                      {sz.extraPrice > 0 ? ` (+${formatPKR(sz.extraPrice)})` : ''}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Extra Toppings / Add-Ons */}
                            {selectedProd.customizationOptions?.addOns?.length > 0 && (
                              <div>
                                <p className="text-[11px] font-bold text-slate-500 mb-1.5">
                                  Extra Cheese, Toppings &amp; Sauces
                                </p>
                                <div className="flex flex-wrap gap-2">
                                  {selectedProd.customizationOptions.addOns.map((ao) => {
                                    const checked = (slotCustom.addOns || []).some((x) => x.name === ao.name);
                                    return (
                                      <button
                                        key={ao.name}
                                        type="button"
                                        onClick={() => toggleSlotAddOn(slot.key, ao)}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                                          checked
                                            ? 'bg-amber-100 dark:bg-amber-950/50 border-[#F59E0B] text-[#0F172A] dark:text-[#F59E0B]'
                                            : 'bg-white dark:bg-[#1E293B] border-slate-200 dark:border-slate-700'
                                        }`}
                                      >
                                        {checked ? '✓ ' : '+ '}
                                        {ao.name} (+{formatPKR(ao.price)})
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {/* Removable Ingredients */}
                            {selectedProd.customizationOptions?.removableIngredients?.length > 0 && (
                              <div>
                                <p className="text-[11px] font-bold text-slate-500 mb-1.5">
                                  Remove Unwanted Ingredients
                                </p>
                                <div className="flex flex-wrap gap-2">
                                  {selectedProd.customizationOptions.removableIngredients.map((ing) => {
                                    const removed = (slotCustom.removedIngredients || []).includes(ing);
                                    return (
                                      <button
                                        key={ing}
                                        type="button"
                                        onClick={() => toggleSlotRemovedIngredient(slot.key, ing)}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                                          removed
                                            ? 'bg-red-100 dark:bg-red-950/40 border-[#DC2626] text-[#DC2626]'
                                            : 'bg-white dark:bg-[#1E293B] border-slate-200 dark:border-slate-700'
                                        }`}
                                      >
                                        {ing}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {/* Spice & Instructions */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <p className="text-[11px] font-bold text-slate-500 mb-1">Spice Level</p>
                                <select
                                  value={slotCustom.spiceChoice || 'Mild'}
                                  onChange={(e) =>
                                    setCustomizations((p) => ({
                                      ...p,
                                      [slot.key]: { ...p[slot.key], spiceChoice: e.target.value }
                                    }))
                                  }
                                  className="w-full bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold"
                                >
                                  {SPICE_LEVELS.map((sp) => (
                                    <option key={sp} value={sp}>{sp}</option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <p className="text-[11px] font-bold text-slate-500 mb-1">Cooking Note (Optional)</p>
                                <input
                                  type="text"
                                  value={slotCustom.specialInstructions || ''}
                                  onChange={(e) =>
                                    setCustomizations((p) => ({
                                      ...p,
                                      [slot.key]: { ...p[slot.key], specialInstructions: e.target.value }
                                    }))
                                  }
                                  placeholder="e.g. Extra crispy, sauce on side"
                                  className="w-full bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Right: Live Meal Combo Summary */}
            <div className="lg:col-span-4">
              <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-4 sticky top-24 shadow-sm">
                <h2 className="font-heading font-black text-xl flex items-center gap-2 text-[#0F172A] dark:text-white">
                  <Flame className="w-5 h-5 text-[#DC2626]" /> Your Custom Combo
                </h2>

                {chosenEntries.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Pick items from the left to unlock automatic combo savings up to 15% OFF.
                  </p>
                ) : (
                  <div className="space-y-3 text-xs">
                    {chosenEntries.map((entry, idx) => {
                      const quotedItem = quote?.items?.[idx];
                      const p = entry.product;
                      const localUnitPrice =
                        (p.discountPrice > 0 ? p.discountPrice : p.price) +
                        (entry.customization.sizeExtra || 0) +
                        (entry.customization.addOns || []).reduce((s, a) => s + Number(a.price || 0), 0);

                      return (
                        <div key={p._id} className="border-b border-slate-100 dark:border-slate-800 pb-2.5 last:border-b-0">
                          <div className="flex items-center justify-between gap-2 font-bold">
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
                              <div className="min-w-0">
                                <p className="truncate text-[#0F172A] dark:text-white">{p.name}</p>
                                <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                  {entry.customization.size} • {entry.customization.spiceChoice}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 font-black">
                              {formatPKR(quotedItem?.price ?? localUnitPrice)}
                            </span>
                          </div>
                          {entry.customization.addOns?.length > 0 && (
                            <p className="text-[10px] text-[#DC2626] dark:text-[#F59E0B] pl-11 mt-0.5">
                              + {entry.customization.addOns.map((a) => a.name).join(', ')}
                            </p>
                          )}
                          {entry.customization.removedIngredients?.length > 0 && (
                            <p className="text-[10px] text-slate-500 pl-11">
                              {entry.customization.removedIngredients.join(', ')}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {quote && (
                  <div className="border-t border-slate-200 dark:border-slate-700 pt-3 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span>Items Value</span>
                      <span className="font-bold">{formatPKR(quote.itemsSubtotalPKR)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-600 font-bold">
                      <span>Combo Discount ({quote.discountPercent}%)</span>
                      <span>-{formatPKR(quote.comboDiscountPKR)}</span>
                    </div>
                    <div className="flex justify-between text-lg font-black text-[#DC2626] dark:text-[#F59E0B] pt-1">
                      <span>Combo Total</span>
                      <span>{formatPKR(quote.finalComboPricePKR)}</span>
                    </div>
                  </div>
                )}

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    disabled={chosenEntries.length === 0}
                    onClick={handleAddComboToCart}
                    className="w-full bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-white py-3 rounded-xl font-black text-xs inline-flex items-center justify-center gap-2 shadow-lg shadow-[#DC2626]/20"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {isEditingExisting ? 'Update Meal Combo in Cart' : 'Add Customized Meal to Cart'}
                  </button>
                  <button
                    type="button"
                    disabled={chosenEntries.length === 0 || submitting}
                    onClick={handleInstantComboOrder}
                    className="w-full bg-[#0F172A] dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50 text-white py-3 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-2"
                  >
                    {submitting ? 'Placing Order...' : 'Instant Pickup Combo Order'} <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {guestModalOpen && !user && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitInstantComboOrder(guestInfo);
                    }}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2.5"
                  >
                    <p className="text-xs font-black">Guest Pickup Details</p>
                    <input
                      type="text"
                      required
                      value={guestInfo.name}
                      onChange={(e) => setGuestInfo((p) => ({ ...p, name: e.target.value }))}
                      placeholder="Full Name"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                    />
                    <input
                      type="tel"
                      required
                      value={guestInfo.phone}
                      onChange={(e) => setGuestInfo((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="Phone (+92 300 1234567)"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                    />
                    <input
                      type="email"
                      required
                      value={guestInfo.email}
                      onChange={(e) => setGuestInfo((p) => ({ ...p, email: e.target.value }))}
                      placeholder="Email Address"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                    />
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="flex-1 bg-[#DC2626] text-white py-2 rounded-xl text-xs font-black"
                      >
                        {submitting ? 'Submitting...' : 'Confirm Pickup'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setGuestModalOpen(false)}
                        className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-bold"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MealBuilder;
