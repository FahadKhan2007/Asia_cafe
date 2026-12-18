const Product = require('../models/Product');
const Category = require('../models/Category');
const Order = require('../models/Order');
const User = require('../models/User');
const Setting = require('../models/Setting');
const { toPaisa, fromPaisa, calcPercentPaisa, sumPaisa } = require('../utils/money');
const { deductInventoryForOrder } = require('../services/inventoryService');
const { notifyOrderPlaced } = require('../services/notificationService');
const { scopeByTenant } = require('../middleware/tenantMiddleware');
const { resolveKitchenStation } = require('../utils/kitchenRouting');

const computeComboDiscountPercent = (slotCount) => {
  if (slotCount >= 4) return 15;
  if (slotCount === 3) return 12;
  if (slotCount === 2) return 8;
  return 0;
};

exports.computeComboDiscountPercent = computeComboDiscountPercent;

// Optional Gemini AI re-ranking when GEMINI_API_KEY is configured server-side
const tryAiRanking = async (candidates, userContextSummary) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || typeof fetch !== 'function') return null;

  try {
    const shortlist = candidates.slice(0, 24).map((p) => ({
      id: p._id.toString(),
      name: p.name,
      category: p.category?.name || '',
      price: p.discountPrice > 0 ? p.discountPrice : p.price,
      rating: p.rating || 4.8,
      isBestSeller: Boolean(p.isBestSeller)
    }));

    const prompt = `You are a restaurant recommender. User profile: ${userContextSummary}. Given these available dishes: ${JSON.stringify(
      shortlist
    )}. Return ONLY a JSON array of up to 8 product ids ranked best to good for this customer.`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2 }
        })
      }
    );
    clearTimeout(timer);

    if (!resp.ok) return null;
    const json = await resp.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const match = text.match(/\[[\s\S]*\]/);
    if (!match) return null;
    const ids = JSON.parse(match[0]);
    if (!Array.isArray(ids) || ids.length === 0) return null;

    const byId = new Map(candidates.map((p) => [p._id.toString(), p]));
    const ordered = ids.map((id) => byId.get(String(id))).filter(Boolean);
    return ordered.length >= 4 ? ordered.slice(0, 8) : null;
  } catch {
    return null;
  }
};

// @desc    AI-assisted + behavioral smart food recommendations
// @route   GET /api/recommendations
// @access  Public (Optional Auth personalizes results)
exports.getRecommendations = async (req, res, next) => {
  try {
    const limit = Math.min(16, Math.max(4, Number(req.query.limit) || 8));
    const availableProducts = await Product.find({
      ...scopeByTenant(req),
      isAvailable: true,
      stockQuantity: { $gt: 0 }
    })
      .populate('category', 'name slug')
      .limit(160)
      .lean();

    if (availableProducts.length === 0) {
      return res.json({ success: true, mode: 'empty', recommendations: [] });
    }

    const affinityCatIds = new Set();
    const affinityProdIds = new Set();
    let userContextSummary = 'Guest visitor looking for popular top-rated dishes';

    if (req.user) {
      const [pastOrders, userDoc] = await Promise.all([
        Order.find({ user: req.user._id, orderStatus: { $nin: ['Cancelled', 'Rejected'] } })
          .sort({ createdAt: -1 })
          .limit(10)
          .lean(),
        User.findById(req.user._id).select('wishlist recentlyViewed').lean()
      ]);

      const orderedProductIds = [];
      for (const ord of pastOrders) {
        for (const item of ord.orderItems || []) {
          if (item.product) {
            affinityProdIds.add(item.product.toString());
            orderedProductIds.push(item.product);
          }
        }
      }

      if (orderedProductIds.length > 0) {
        const prevProds = await Product.find({ _id: { $in: orderedProductIds } }).select('category').lean();
        for (const pp of prevProds) {
          if (pp.category) affinityCatIds.add(pp.category.toString());
        }
      }

      for (const w of userDoc?.wishlist || []) affinityProdIds.add(w.toString());
      for (const r of userDoc?.recentlyViewed || []) affinityProdIds.add(r.toString());
      userContextSummary = `Returning customer with ${pastOrders.length} prior orders and ${affinityCatIds.size} preferred categories`;
    }

    // Score every product deterministically
    const scored = availableProducts.map((p) => {
      let score = Number(p.rating || 4.5) * 10 + Math.min(25, Number(p.soldCount || 0) * 0.5);
      if (p.isBestSeller) score += 15;
      if (p.isFeatured) score += 10;
      if (p.discountPrice > 0 && p.discountPrice < p.price) score += 6;
      if (p.category?._id && affinityCatIds.has(p.category._id.toString())) score += 25;
      if (affinityProdIds.has(p._id.toString())) score += 18;
      return { product: p, score };
    });

    scored.sort((a, b) => b.score - a.score);
    const topDeterministic = scored.slice(0, limit).map((s) => s.product);

    const aiRanked = await tryAiRanking(
      scored.slice(0, 24).map((s) => s.product),
      userContextSummary
    );

    res.json({
      success: true,
      mode: aiRanked ? 'ai' : 'smart_fallback',
      personalized: Boolean(req.user && (affinityCatIds.size > 0 || affinityProdIds.size > 0)),
      recommendations: aiRanked || topDeterministic
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Fetch grouped catalog options for the Custom Meal Deal Builder
// @route   GET /api/meal-deals/options
// @access  Public
exports.getMealDealOptions = async (req, res, next) => {
  try {
    const categories = await Category.find({ isActive: true }).select('_id name slug').lean();
    const catSlugMap = new Map(categories.map((c) => [c._id.toString(), c.slug]));

    const products = await Product.find({
      ...scopeByTenant(req),
      isAvailable: true,
      stockQuantity: { $gt: 0 }
    })
      .populate('category', 'name slug')
      .lean();

    const mainSlugs = new Set(['burgers', 'pizza', 'fried-chicken', 'sandwiches', 'shawarma', 'bbq', 'pasta', 'rice-and-biryani']);
    const sideSlugs = new Set(['french-fries', 'snacks']);
    const drinkSlugs = new Set(['cold-drinks', 'fresh-juices', 'coffee-and-tea']);
    const dessertSlugs = new Set(['desserts', 'ice-cream']);

    const slots = { mains: [], sides: [], drinks: [], desserts: [] };
    for (const p of products) {
      const slug = p.category?.slug || catSlugMap.get(p.category?.toString()) || '';
      if (mainSlugs.has(slug)) slots.mains.push(p);
      else if (sideSlugs.has(slug)) slots.sides.push(p);
      else if (drinkSlugs.has(slug)) slots.drinks.push(p);
      else if (dessertSlugs.has(slug)) slots.desserts.push(p);
    }

    res.json({
      success: true,
      discountTiers: { 2: 8, 3: 12, 4: 15 },
      slots: {
        mains: slots.mains.slice(0, 20),
        sides: slots.sides.slice(0, 20),
        drinks: slots.drinks.slice(0, 20),
        desserts: slots.desserts.slice(0, 20)
      }
    });
  } catch (error) {
    next(error);
  }
};

const resolveMealSizeFromDb = (dbSizes, requestedSize, globalMealSize) => {
  if (!Array.isArray(dbSizes) || dbSizes.length === 0) {
    return { sizeName: requestedSize || globalMealSize || 'Regular', sizeExtraPaisa: 0 };
  }

  if (requestedSize) {
    const exact = dbSizes.find((s) => s.name.toLowerCase() === String(requestedSize).toLowerCase());
    if (exact) {
      return { sizeName: exact.name, sizeExtraPaisa: toPaisa(exact.extraPrice || 0) };
    }
  }

  if (globalMealSize && globalMealSize !== 'Regular') {
    const keyword = String(globalMealSize).toLowerCase();
    const matched = dbSizes.find((s) => {
      const n = s.name.toLowerCase();
      if (keyword === 'medium') return n.includes('medium') || n.includes('double') || n.includes('12"');
      if (keyword === 'large') return n.includes('large') || n.includes('jumbo') || n.includes('triple') || n.includes('14"') || n.includes('bucket') || n.includes('monster');
      return n.includes(keyword);
    });
    if (matched) {
      return { sizeName: matched.name, sizeExtraPaisa: toPaisa(matched.extraPrice || 0) };
    }
  }

  return { sizeName: dbSizes[0]?.name || 'Regular', sizeExtraPaisa: toPaisa(dbSizes[0]?.extraPrice || 0) };
};

const normalizeMealSelections = ({ slots = {}, slotDetails = {}, items = [], mealSize = 'Regular' }) => {
  if (Array.isArray(items) && items.length > 0) {
    return items
      .filter((it) => it && (it.productId || it.product))
      .map((it) => ({
        productId: String(it.productId || it.product),
        size: it.size || '',
        mealSize: it.mealSize || mealSize,
        addOns: Array.isArray(it.addOns) ? it.addOns : [],
        removedIngredients: Array.isArray(it.removedIngredients) ? it.removedIngredients : [],
        spiceChoice: it.spiceChoice || '',
        specialInstructions: String(it.specialInstructions || '').slice(0, 300)
      }));
  }

  const slotKeys = ['mainId', 'sideId', 'drinkId', 'dessertId'];
  const normalized = [];
  for (const key of slotKeys) {
    const detail = slotDetails?.[key];
    const id = detail?.productId || slots?.[key];
    if (!id) continue;
    normalized.push({
      productId: String(id),
      size: detail?.size || '',
      mealSize,
      addOns: Array.isArray(detail?.addOns) ? detail.addOns : [],
      removedIngredients: Array.isArray(detail?.removedIngredients) ? detail.removedIngredients : [],
      spiceChoice: detail?.spiceChoice || '',
      specialInstructions: String(detail?.specialInstructions || '').slice(0, 300)
    });
  }
  return normalized;
};

const evaluateMealSelectionServerSide = async (req, selectionInput, quantity = 1) => {
  const entries = Array.isArray(selectionInput)
    ? selectionInput.filter(Boolean).map((item) =>
        typeof item === 'string'
          ? { productId: item, size: '', mealSize: 'Regular', addOns: [], removedIngredients: [], spiceChoice: '', specialInstructions: '' }
          : item
      )
    : normalizeMealSelections(selectionInput || {});

  const uniqueIds = Array.from(new Set(entries.map((e) => String(e.productId)).filter(Boolean)));
  if (uniqueIds.length === 0) {
    throw Object.assign(new Error('Select at least one dish for your meal deal'), { statusCode: 400 });
  }

  const dbProducts = await Product.find({ _id: { $in: uniqueIds }, ...scopeByTenant(req) }).populate('category', 'slug');
  if (dbProducts.length !== uniqueIds.length) {
    throw Object.assign(new Error('One or more selected items do not exist'), { statusCode: 404 });
  }

  const prodMap = new Map(dbProducts.map((p) => [p._id.toString(), p]));
  const qty = Math.max(1, parseInt(quantity, 10) || 1);
  let rawItemsPaisa = 0;
  const resolvedItems = [];
  const seenProdIds = new Set();

  for (const entry of entries) {
    const idStr = String(entry.productId);
    if (seenProdIds.has(idStr)) continue;
    seenProdIds.add(idStr);

    const prod = prodMap.get(idStr);
    if (!prod || !prod.isAvailable || (typeof prod.stockQuantity === 'number' && prod.stockQuantity < qty)) {
      throw Object.assign(new Error(`"${prod?.name || 'Item'}" does not have sufficient stock`), { statusCode: 400 });
    }

    const basePrice = prod.discountPrice && prod.discountPrice > 0 ? prod.discountPrice : prod.price;
    const basePaisa = toPaisa(basePrice);

    const { sizeName, sizeExtraPaisa } = resolveMealSizeFromDb(
      prod.customizationOptions?.sizes || [],
      entry.size,
      entry.mealSize
    );

    let addOnsPaisa = 0;
    const verifiedAddOns = [];
    const dbAddOns = prod.customizationOptions?.addOns || [];
    for (const reqAddOn of entry.addOns || []) {
      const targetName = typeof reqAddOn === 'string' ? reqAddOn : reqAddOn?.name;
      if (!targetName) continue;
      const matchedAddOn = dbAddOns.find((a) => a.name.toLowerCase() === String(targetName).toLowerCase());
      if (matchedAddOn) {
        const p = toPaisa(matchedAddOn.price || 0);
        addOnsPaisa += p;
        verifiedAddOns.push({ name: matchedAddOn.name, price: fromPaisa(p) });
      }
    }

    const unitPaisa = Math.max(0, sumPaisa(basePaisa, sizeExtraPaisa, addOnsPaisa));
    const itemTotalPaisa = unitPaisa * qty;
    rawItemsPaisa += itemTotalPaisa;

    resolvedItems.push({
      product: prod._id,
      sku: prod.sku || '',
      name: prod.name,
      image: prod.image,
      basePriceSnapshot: basePrice,
      price: fromPaisa(unitPaisa),
      quantity: qty,
      size: sizeName,
      sizeExtra: fromPaisa(sizeExtraPaisa),
      addOns: verifiedAddOns,
      removedIngredients: Array.isArray(entry.removedIngredients)
        ? entry.removedIngredients.slice(0, 15).map((r) => String(r).slice(0, 60))
        : [],
      spiceChoice: entry.spiceChoice || prod.spiceLevel || 'Mild',
      specialInstructions: String(entry.specialInstructions || 'Custom Meal Deal Builder').slice(0, 300),
      kitchenStation: resolveKitchenStation(prod.name, prod.category?.slug),
      prepStatus: 'Pending',
      itemTotal: fromPaisa(itemTotalPaisa)
    });
  }

  const discountPercent = computeComboDiscountPercent(resolvedItems.length);
  const comboDiscountPaisa = calcPercentPaisa(rawItemsPaisa, discountPercent);
  const finalComboPaisa = Math.max(0, rawItemsPaisa - comboDiscountPaisa);

  return {
    resolvedItems,
    slotCount: resolvedItems.length,
    discountPercent,
    rawItemsPaisa,
    comboDiscountPaisa,
    finalComboPaisa
  };
};

// @desc    Calculate Meal Deal Builder price & combo discount on server in integer paisas
// @route   POST /api/meal-deals/calculate
// @access  Public
exports.calculateMealDeal = async (req, res, next) => {
  try {
    const { slots = {}, slotDetails = {}, items = [], mealSize = 'Regular', quantity = 1 } = req.body;
    const calc = await evaluateMealSelectionServerSide(req, { slots, slotDetails, items, mealSize }, quantity);

    res.json({
      success: true,
      slotCount: calc.slotCount,
      discountPercent: calc.discountPercent,
      itemsSubtotalPKR: fromPaisa(calc.rawItemsPaisa),
      comboDiscountPKR: fromPaisa(calc.comboDiscountPaisa),
      finalComboPricePKR: fromPaisa(calc.finalComboPaisa),
      items: calc.resolvedItems
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
};

// @desc    Place verified Custom Meal Deal order directly
// @route   POST /api/meal-deals/order
// @access  Public / Optional Auth
exports.placeMealDealOrder = async (req, res, next) => {
  try {
    const {
      slots = {},
      slotDetails = {},
      items = [],
      mealSize = 'Regular',
      quantity = 1,
      customerInfo,
      orderType = 'pickup',
      shippingAddress = {}
    } = req.body;
    if (!customerInfo?.name || !customerInfo?.phone || !customerInfo?.email) {
      return res.status(400).json({ success: false, message: 'Customer name, phone, and email are required' });
    }

    const calc = await evaluateMealSelectionServerSide(req, { slots, slotDetails, items, mealSize }, quantity);

    let setting = await Setting.findOne(scopeByTenant(req));
    if (!setting) setting = await Setting.create({ tenantId: req.tenantId || null });

    const shippingPaisa =
      orderType === 'delivery' && calc.finalComboPaisa < toPaisa(setting.freeDeliveryThreshold || 2500)
        ? toPaisa(setting.deliveryCharge || 150)
        : 0;
    const taxPaisa = calcPercentPaisa(calc.finalComboPaisa, setting.taxPercentage || 0);
    const totalPaisa = sumPaisa(calc.finalComboPaisa, shippingPaisa, taxPaisa);

    const orderNumber = `DEAL-${Math.floor(10000 + Math.random() * 90000)}`;
    const order = await Order.create({
      tenantId: req.tenantId || null,
      user: req.user ? req.user._id : null,
      orderNumber,
      orderType,
      fulfillmentType: orderType === 'pickup' ? 'Self Pickup' : 'Home Delivery',
      orderItems: calc.resolvedItems,
      customerInfo,
      shippingAddress: {
        address: shippingAddress.address || (orderType === 'pickup' ? 'Self Pickup at Restaurant' : ''),
        city: shippingAddress.city || setting.city || 'Lahore',
        area: shippingAddress.area || ''
      },
      paymentMethod: 'Cash on Delivery',
      itemsPrice: fromPaisa(calc.rawItemsPaisa),
      discountPrice: fromPaisa(calc.comboDiscountPaisa),
      taxPrice: fromPaisa(taxPaisa),
      shippingPrice: fromPaisa(shippingPaisa),
      totalPrice: fromPaisa(totalPaisa),
      minorUnitSnapshot: {
        itemsPaisa: calc.rawItemsPaisa,
        discountPaisa: calc.comboDiscountPaisa,
        taxPaisa,
        shippingPaisa,
        totalPaisa
      },
      orderStatus: 'Order Placed',
      statusTimeline: [
        {
          previousStatus: '',
          status: 'Order Placed',
          timestamp: new Date(),
          updatedBy: req.user ? req.user._id : null,
          updatedByName: customerInfo.name,
          note: `Custom ${calc.slotCount}-item Meal Deal (${calc.discountPercent}% combo savings)`
        }
      ]
    });

    const io = req.app.get('io');
    await deductInventoryForOrder(order, req.user?._id || null, io);
    await notifyOrderPlaced(order, io);

    res.status(201).json({ success: true, order });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
};
