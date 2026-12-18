import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import API from '../api/api';
import { useAuth } from './AuthContext';

const CartContext = createContext();

const safeParse = (key, fallback) => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
};

export const CartProvider = ({ children }) => {
  const { user } = useAuth();
  const [cartItems, setCartItems] = useState(() => safeParse('asia_cafe_cart', []));
  const [coupon, setCoupon] = useState(() => safeParse('asia_cafe_coupon', null));
  const [orderType, setOrderType] = useState(() => localStorage.getItem('asia_cafe_order_type') || 'delivery');
  const [selectedZone, setSelectedZone] = useState(() => safeParse('asia_cafe_zone', null));
  const [redeemPoints, setRedeemPoints] = useState(0);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [compareItems, setCompareItems] = useState([]);

  const toggleCompareItem = (product) => {
    setCompareItems((prev) => {
      if (prev.some((p) => p._id === product._id)) {
        return prev.filter((p) => p._id !== product._id);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), product];
      }
      return [...prev, product];
    });
  };
  const clearCompare = () => setCompareItems([]);

  const [settings, setSettings] = useState({
    deliveryCharge: 150,
    minimumOrderAmount: 500,
    freeDeliveryThreshold: 2500,
    taxPercentage: 15,
    isAcceptingOrders: true,
    currency: 'Rs.',
    loyaltyEnabled: true,
    loyaltyPointValueRs: 1,
    deliveryZones: []
  });

  const refreshSettings = useCallback(async () => {
    try {
      const { data } = await API.get('/settings');
      if (data.success && data.settings) {
        setSettings(data.settings);
        if (!selectedZone && data.settings.deliveryZones?.length > 0) {
          const activeZones = data.settings.deliveryZones.filter((z) => z.isActive && z.fee > 0);
          if (activeZones[0]) setSelectedZone(activeZones[0]);
        }
      }
    } catch (err) {
      console.error('Error loading settings:', err.message);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  // Keep cached cart item images in sync with latest backend product photos
  useEffect(() => {
    if (cartItems.length === 0) return;
    let active = true;
    API.get('/products?limit=200')
      .then((res) => {
        if (!active) return;
        const catalog = res?.data?.products;
        if (!Array.isArray(catalog) || catalog.length === 0) return;
        const imgMap = new Map(catalog.map((p) => [p._id, p.image]));
        setCartItems((prev) => {
          let changed = false;
          const next = prev.map((it) => {
            const freshImg = imgMap.get(it.product);
            if (freshImg && it.image !== freshImg) {
              changed = true;
              return { ...it, image: freshImg };
            }
            return it;
          });
          return changed ? next : prev;
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const hydratedForUserRef = React.useRef('');

  // Restore DB savedCart on login when local cart is empty before syncing
  useEffect(() => {
    if (!user?._id) {
      hydratedForUserRef.current = '';
      return;
    }
    if (hydratedForUserRef.current === user._id) return;
    hydratedForUserRef.current = user._id;

    if (cartItems.length === 0 && Array.isArray(user.savedCart) && user.savedCart.length > 0) {
      const restored = user.savedCart.map((item) => {
        const qty = Math.max(1, Number(item.quantity) || 1);
        const unitPrice = Number(item.price) || 0;
        const key =
          item.cartKey ||
          generateCartKey(
            item.product,
            item.size,
            item.addOns,
            item.removedIngredients,
            item.drinkChoice,
            item.spiceChoice,
            item.comboGroupId
          );
        return {
          ...item,
          cartKey: key,
          quantity: qty,
          itemTotal: item.itemTotal ?? Math.round(unitPrice * qty * 100) / 100
        };
      });
      setCartItems(restored);
    }
  }, [user?._id]);

  // Persist cart locally and sync to MongoDB when authenticated
  useEffect(() => {
    localStorage.setItem('asia_cafe_cart', JSON.stringify(cartItems));
    if (user) {
      const payload = cartItems.map((item) => ({
        cartKey: item.cartKey,
        product: item.product,
        name: item.name,
        slug: item.slug || '',
        image: item.image,
        price: item.price,
        basePrice: item.basePrice || item.price,
        quantity: item.quantity,
        size: item.size,
        drinkChoice: item.drinkChoice || '',
        spiceChoice: item.spiceChoice || '',
        addOns: item.addOns || [],
        removedIngredients: item.removedIngredients || [],
        specialInstructions: item.specialInstructions || '',
        comboGroupId: item.comboGroupId || '',
        comboLabel: item.comboLabel || '',
        itemTotal: item.itemTotal
      }));
      API.put('/auth/cart', { items: payload }).catch(() => {});
    }
  }, [cartItems, user?._id]);

  useEffect(() => {
    localStorage.setItem('asia_cafe_order_type', orderType);
  }, [orderType]);

  useEffect(() => {
    if (selectedZone) {
      localStorage.setItem('asia_cafe_zone', JSON.stringify(selectedZone));
    }
  }, [selectedZone]);

  useEffect(() => {
    if (coupon) {
      localStorage.setItem('asia_cafe_coupon', JSON.stringify(coupon));
    } else {
      localStorage.removeItem('asia_cafe_coupon');
    }
  }, [coupon]);

  const generateCartKey = (
    productId,
    size,
    addOns,
    removed,
    drinkChoice = '',
    spiceChoice = '',
    comboGroupId = ''
  ) => {
    const addOnKey = (addOns || []).map((a) => a.name).sort().join('|');
    const removedKey = (removed || []).sort().join('|');
    return `${comboGroupId || 'single'}_${productId}_${size || 'std'}_${drinkChoice || 'nodrink'}_${spiceChoice || 'nospice'}_${addOnKey}_${removedKey}`;
  };

  const computeUnitPrice = (product, customization = {}) => {
    const basePrice =
      product.discountPrice && product.discountPrice > 0 ? Number(product.discountPrice) : Number(product.price);
    const sizeExtra = Number(customization.sizeExtra) || 0;
    const drinkExtra = Number(customization.drinkExtra) || 0;
    const addOnsTotal = (customization.addOns || []).reduce((sum, a) => sum + (Number(a.price) || 0), 0);
    return Math.round((basePrice + sizeExtra + drinkExtra + addOnsTotal) * 100) / 100;
  };

  const addToCart = (product, quantity = 1, customization = {}) => {
    const size = customization.size || product.customizationOptions?.sizes?.[0]?.name || 'Regular';
    const addOns = customization.addOns || [];
    const removedIngredients = customization.removedIngredients || [];
    const specialInstructions = customization.specialInstructions || '';
    const drinkChoice = customization.drinkChoice || '';
    const spiceChoice = customization.spiceChoice || '';
    const comboGroupId = customization.comboGroupId || '';
    const comboLabel = customization.comboLabel || '';
    const sizeExtra = Number(customization.sizeExtra) || 0;
    const drinkExtra = Number(customization.drinkExtra) || 0;

    const unitPrice = computeUnitPrice(product, customization);
    const cartKey = generateCartKey(
      product._id,
      size,
      addOns,
      removedIngredients,
      drinkChoice,
      spiceChoice,
      comboGroupId
    );

    setCartItems((prevItems) => {
      const existingIndex = prevItems.findIndex((item) => item.cartKey === cartKey);
      if (existingIndex > -1) {
        const updated = [...prevItems];
        const newQty = updated[existingIndex].quantity + quantity;
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: newQty,
          itemTotal: Math.round(unitPrice * newQty * 100) / 100
        };
        return updated;
      }
      return [
        ...prevItems,
        {
          cartKey,
          product: product._id,
          name: product.name,
          slug: product.slug,
          image: product.image,
          price: unitPrice,
          basePrice:
            product.discountPrice && product.discountPrice > 0 ? product.discountPrice : product.price,
          sizeExtra,
          drinkExtra,
          quantity,
          size,
          drinkChoice,
          spiceChoice,
          addOns,
          removedIngredients,
          specialInstructions,
          comboGroupId,
          comboLabel,
          itemTotal: Math.round(unitPrice * quantity * 100) / 100
        }
      ];
    });
  };

  const addMealComboToCart = (comboEntries = [], existingComboGroupId = null) => {
    if (!Array.isArray(comboEntries) || comboEntries.length === 0) return null;
    const groupId = existingComboGroupId || `combo-${Date.now()}`;
    const distinctCount = new Set(comboEntries.map((e) => e.product?._id)).size;
    const pct = distinctCount >= 4 ? 15 : distinctCount === 3 ? 12 : distinctCount === 2 ? 8 : 0;
    const label = pct > 0 ? `Custom ${distinctCount}-Item Meal Deal (${pct}% OFF)` : 'Custom Meal Deal';

    setCartItems((prev) => {
      const filtered = existingComboGroupId ? prev.filter((item) => item.comboGroupId !== existingComboGroupId) : prev;
      const newItems = comboEntries.map(({ product, customization = {}, quantity = 1 }) => {
        const size = customization.size || product.customizationOptions?.sizes?.[0]?.name || 'Regular';
        const addOns = customization.addOns || [];
        const removedIngredients = customization.removedIngredients || [];
        const specialInstructions = customization.specialInstructions || 'Custom Meal Deal Builder';
        const drinkChoice = customization.drinkChoice || '';
        const spiceChoice = customization.spiceChoice || product.spiceLevel || 'Mild';
        const sizeExtra = Number(customization.sizeExtra) || 0;
        const drinkExtra = Number(customization.drinkExtra) || 0;
        const unitPrice = computeUnitPrice(product, customization);
        const cartKey = generateCartKey(
          product._id,
          size,
          addOns,
          removedIngredients,
          drinkChoice,
          spiceChoice,
          groupId
        );
        return {
          cartKey,
          product: product._id,
          name: product.name,
          slug: product.slug,
          image: product.image,
          price: unitPrice,
          basePrice:
            product.discountPrice && product.discountPrice > 0 ? product.discountPrice : product.price,
          sizeExtra,
          drinkExtra,
          quantity,
          size,
          drinkChoice,
          spiceChoice,
          addOns,
          removedIngredients,
          specialInstructions,
          comboGroupId: groupId,
          comboLabel: label,
          itemTotal: Math.round(unitPrice * quantity * 100) / 100
        };
      });
      return [...filtered, ...newItems];
    });
    return groupId;
  };

  const updateCartItemCustomization = (oldCartKey, product, newCustomization) => {
    setCartItems((prev) => {
      const target = prev.find((i) => i.cartKey === oldCartKey);
      if (!target) return prev;

      const size = newCustomization.size || target.size;
      const addOns = newCustomization.addOns || [];
      const removedIngredients = newCustomization.removedIngredients || [];
      const specialInstructions = newCustomization.specialInstructions || '';
      const drinkChoice = newCustomization.drinkChoice || '';
      const spiceChoice = newCustomization.spiceChoice || '';
      const sizeExtra = Number(newCustomization.sizeExtra) || 0;
      const drinkExtra = Number(newCustomization.drinkExtra) || 0;

      const unitPrice = computeUnitPrice(product, newCustomization);
      const newKey = generateCartKey(target.product, size, addOns, removedIngredients, drinkChoice, spiceChoice);

      return prev.map((item) =>
        item.cartKey === oldCartKey
          ? {
              ...item,
              cartKey: newKey,
              size,
              drinkChoice,
              spiceChoice,
              addOns,
              removedIngredients,
              specialInstructions,
              sizeExtra,
              drinkExtra,
              price: unitPrice,
              itemTotal: Math.round(unitPrice * item.quantity * 100) / 100
            }
          : item
      );
    });
  };

  const removeFromCart = (cartKey) => {
    setCartItems((prev) => prev.filter((item) => item.cartKey !== cartKey));
  };

  const updateQuantity = (cartKey, newQty) => {
    if (newQty <= 0) {
      removeFromCart(cartKey);
      return;
    }
    setCartItems((prev) =>
      prev.map((item) =>
        item.cartKey === cartKey
          ? {
              ...item,
              quantity: newQty,
              itemTotal: Math.round(item.price * newQty * 100) / 100
            }
          : item
      )
    );
  };

  const clearCart = () => {
    setCartItems([]);
    setCoupon(null);
    setRedeemPoints(0);
  };

  const subtotal = Math.round(cartItems.reduce((sum, item) => sum + item.itemTotal, 0) * 100) / 100;

  const applyCoupon = async (code) => {
    if (!code || !code.trim()) {
      throw new Error('Please enter a coupon code');
    }
    const { data } = await API.post('/coupons/validate', {
      code: code.trim(),
      orderAmount: subtotal
    });
    if (data.success && data.coupon) {
      setCoupon(data.coupon);
      return data.coupon;
    }
  };

  const removeCoupon = () => setCoupon(null);

  let discount = 0;
  let freeDeliveryFromCoupon = false;
  if (coupon && subtotal > 0 && subtotal >= (coupon.minOrderAmount || 0)) {
    if (coupon.discountType === 'free_delivery') {
      freeDeliveryFromCoupon = true;
    } else if (coupon.discountType === 'percentage') {
      discount = (subtotal * coupon.discountAmount) / 100;
      if (coupon.maxDiscountAmount > 0 && discount > coupon.maxDiscountAmount) {
        discount = coupon.maxDiscountAmount;
      }
    } else {
      discount = coupon.discountAmount;
    }
    discount = Math.min(discount, subtotal);
    discount = Math.round(discount * 100) / 100;
  }

  const comboDiscount = (() => {
    const groups = new Map();
    for (const item of cartItems) {
      if (!item.comboGroupId) continue;
      if (!groups.has(item.comboGroupId)) groups.set(item.comboGroupId, []);
      groups.get(item.comboGroupId).push(item);
    }
    let totalSaved = 0;
    for (const group of groups.values()) {
      const distinctCount = new Set(group.map((i) => String(i.product))).size;
      const pct = distinctCount >= 4 ? 15 : distinctCount === 3 ? 12 : distinctCount === 2 ? 8 : 0;
      if (pct > 0) {
        const groupSum = group.reduce((s, i) => s + Number(i.itemTotal || 0), 0);
        totalSaved += Math.round(((groupSum * pct) / 100) * 100) / 100;
      }
    }
    return Math.min(subtotal, Math.round(totalSaved * 100) / 100);
  })();

  const loyaltyValue = settings.loyaltyEnabled
    ? Math.min(
        Math.max(0, Number(redeemPoints) || 0) * (settings.loyaltyPointValueRs || 1),
        Math.max(0, subtotal - discount - comboDiscount)
      )
    : 0;

  const freeThreshold = Number(settings.freeDeliveryThreshold || 2500);
  const zoneFee =
    orderType === 'pickup'
      ? 0
      : selectedZone?.fee !== undefined
      ? Number(selectedZone.fee)
      : Number(settings.deliveryCharge || 150);

  const deliveryFee =
    subtotal === 0 || orderType === 'pickup' || freeDeliveryFromCoupon || subtotal >= freeThreshold ? 0 : zoneFee;

  const freeDeliveryRemaining = Math.max(0, freeThreshold - subtotal);
  const freeDeliveryProgress = Math.min(100, Math.round((subtotal / Math.max(1, freeThreshold)) * 100));

  const taxableAmount = Math.max(0, subtotal - discount - comboDiscount - loyaltyValue);
  const tax = Math.round((taxableAmount * (Number(settings.taxPercentage) || 15)) / 100);
  const total = Math.max(0, Math.round((taxableAmount + deliveryFee + tax) * 100) / 100);
  const totalCartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        cartItems,
        addToCart,
        addMealComboToCart,
        updateCartItemCustomization,
        removeFromCart,
        updateQuantity,
        clearCart,
        subtotal,
        discount,
        comboDiscount,
        loyaltyValue,
        redeemPoints,
        setRedeemPoints,
        deliveryFee,
        tax,
        total,
        coupon,
        applyCoupon,
        removeCoupon,
        totalCartCount,
        settings,
        refreshSettings,
        orderType,
        setOrderType,
        selectedZone,
        setSelectedZone,
        freeDeliveryRemaining,
        freeDeliveryProgress,
        cartDrawerOpen,
        setCartDrawerOpen,
        compareItems,
        toggleCompareItem,
        clearCompare
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
