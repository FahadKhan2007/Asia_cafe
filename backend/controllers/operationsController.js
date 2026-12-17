const crypto = require('crypto');
const QRCode = require('qrcode');
const DiningTable = require('../models/DiningTable');
const Branch = require('../models/Branch');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Order = require('../models/Order');
const Setting = require('../models/Setting');
const User = require('../models/User');
const Inventory = require('../models/Inventory');
const InventoryMovement = require('../models/InventoryMovement');
const CashierSession = require('../models/CashierSession');
const RecipeVersion = require('../models/RecipeVersion');
const PrepWasteLog = require('../models/PrepWasteLog');
const OperationalChecklist = require('../models/OperationalChecklist');
const EquipmentMaintenance = require('../models/EquipmentMaintenance');
const ShiftHandover = require('../models/ShiftHandover');
const { toPaisa, fromPaisa, calcPercentPaisa } = require('../utils/money');
const { deductInventoryForOrder, syncProductsForInventory } = require('../services/inventoryService');
const { recordAudit } = require('../services/auditService');
const { scopeByTenant } = require('../middleware/tenantMiddleware');
const { listProviderConfigs } = require('../services/paymentService');
const {
  KITCHEN_STATIONS,
  resolveKitchenStation,
  summarizeOrderStations
} = require('../utils/kitchenRouting');
const { getTables } = require('./posController');

const DEFAULT_CHECKLIST_ITEMS = {
  Opening: [
    'Verify refrigerator & freezer temperatures (<= 4°C / -18°C)',
    'Calibrate fryers, chargrill & pizza deck ovens',
    'Inspect daily fresh produce & protein prep batches (FEFO)',
    'Verify POS register float & Kitchen KDS audio/socket connection',
    'Sanitize dining tables, QR table stands & handwash stations'
  ],
  Closing: [
    'Count cash drawer and close active CashierSession',
    'Record prep & spoilage waste logs in inventory',
    'Wrap, label & date remaining prep containers (FEFO)',
    'Deep-clean flat-top grill, fryers & exhaust hoods',
    'Verify gas valves, ovens & HVAC power off'
  ],
  'Daily Sanitation': [
    'Sanitize cutting boards & color-coded prep knives',
    'Verify sanitizer solution concentration (200 ppm)',
    'Empty & sanitize grease traps and floor drains'
  ],
  'Food Safety': [
    'Audit expired or expiring-within-48h batches',
    'Check cooked poultry core temperature (>= 74°C)',
    'Verify allergen prep zone separation'
  ]
};

const computeOrderPriorityScore = (order, nowMs = Date.now()) => {
  const priorityWeight = order.priority === 'VIP' ? 120 : order.priority === 'High' ? 60 : 0;
  const ageMinutes = Math.max(0, Math.floor((nowMs - new Date(order.createdAt).getTime()) / 60000));
  const overdueBonus = ageMinutes >= 15 ? 75 : 0;
  const deadlineBonus =
    order.prepDeadline && new Date(order.prepDeadline).getTime() - nowMs <= 5 * 60000 ? 35 : 0;
  return priorityWeight + ageMinutes * 4 + overdueBonus + deadlineBonus;
};

const buildValidatedTableItems = async (orderItems = []) => {
  let itemsPaisa = 0;
  const validatedOrderItems = [];

  for (const item of orderItems) {
    const dbProduct = await Product.findById(item.product).populate('category', 'slug');
    if (!dbProduct) {
      const err = new Error(`Product ${item.product} not found`);
      err.statusCode = 404;
      throw err;
    }
    if (!dbProduct.isAvailable) {
      const err = new Error(`"${dbProduct.name}" is currently unavailable`);
      err.statusCode = 400;
      throw err;
    }
    const quantity = Math.max(1, parseInt(item.quantity, 10) || 1);
    if (typeof dbProduct.stockQuantity === 'number' && dbProduct.stockQuantity < quantity) {
      const err = new Error(`Only ${dbProduct.stockQuantity} unit(s) of "${dbProduct.name}" remaining`);
      err.statusCode = 400;
      throw err;
    }

    const basePrice =
      dbProduct.discountPrice && dbProduct.discountPrice > 0 ? dbProduct.discountPrice : dbProduct.price;

    let sizeExtra = 0;
    const chosenSize = item.size || 'Regular';
    if (dbProduct.customizationOptions?.sizes?.length) {
      const matched = dbProduct.customizationOptions.sizes.find((s) => s.name === chosenSize);
      if (matched) sizeExtra = Number(matched.extraPrice) || 0;
    }

    let drinkExtra = 0;
    if (item.drinkChoice && dbProduct.customizationOptions?.drinkOptions?.length) {
      const matchedDrink = dbProduct.customizationOptions.drinkOptions.find((d) => d.name === item.drinkChoice);
      if (matchedDrink) drinkExtra = Number(matchedDrink.extraPrice) || 0;
    }

    const validatedAddOns = [];
    let addOnsTotal = 0;
    if (Array.isArray(item.addOns) && dbProduct.customizationOptions?.addOns?.length) {
      for (const reqAddOn of item.addOns) {
        const matched = dbProduct.customizationOptions.addOns.find((a) => a.name === reqAddOn.name);
        if (matched) {
          const p = Number(matched.price) || 0;
          addOnsTotal += p;
          validatedAddOns.push({ name: matched.name, price: p });
        }
      }
    }

    // Validate requested ingredient substitution surcharge if applicable
    let substitutionExtraPaisa = 0;
    let subNote = '';
    if (item.substitution && dbProduct.substitutions?.length) {
      const matchedSub = dbProduct.substitutions.find(
        (s) =>
          s.isAvailable !== false &&
          s.substituteIngredient === item.substitution
      );
      if (matchedSub) {
        substitutionExtraPaisa = Number(matchedSub.extraPricePaisa) || 0;
        subNote = `[Sub: ${matchedSub.originalIngredient} -> ${matchedSub.substituteIngredient}]`;
      }
    }

    const unitPricePaisa =
      toPaisa(basePrice) + toPaisa(sizeExtra) + toPaisa(drinkExtra) + toPaisa(addOnsTotal) + substitutionExtraPaisa;
    const itemTotalPaisa = unitPricePaisa * quantity;
    itemsPaisa += itemTotalPaisa;

    const noteParts = [subNote, item.specialInstructions || ''].filter(Boolean);

    validatedOrderItems.push({
      product: dbProduct._id,
      sku: dbProduct.sku || '',
      name: dbProduct.name,
      image: dbProduct.image,
      basePriceSnapshot: basePrice,
      price: fromPaisa(unitPricePaisa),
      quantity,
      size: chosenSize,
      drinkChoice: item.drinkChoice || '',
      spiceChoice: item.spiceChoice || '',
      addOns: validatedAddOns,
      removedIngredients: Array.isArray(item.removedIngredients) ? item.removedIngredients : [],
      specialInstructions: noteParts.join(' '),
      kitchenStation: resolveKitchenStation(dbProduct.name, dbProduct.category?.slug),
      prepStatus: 'Pending',
      itemTotal: fromPaisa(itemTotalPaisa)
    });
  }

  return { itemsPaisa, validatedOrderItems };
};

// ==========================================
// 1. FLOOR PLAN VISUAL MANAGEMENT & QR ORDERING
// ==========================================

// @desc    Get visual floor plan tables + assignable waiters
// @route   GET /api/ops/tables/floor-plan
exports.getFloorPlan = async (req, res, next) => {
  try {
    // Ensure default tables & QR tokens exist cleanly
    let tables = [];
    const captureJson = {
      json: (payload) => {
        tables = payload?.tables || [];
      }
    };
    await getTables(req, captureJson, (err) => {
      if (err) throw err;
    });

    const populatedTables = await DiningTable.find(scopeByTenant(req))
      .populate('currentOrderId', 'orderNumber totalPrice orderStatus paymentStatus')
      .populate('assignedWaiter', 'name role')
      .sort({ tableNumber: 1 });

    const waiters = await User.find({
      ...scopeByTenant(req),
      role: { $in: ['waiter', 'manager', 'restaurant_admin'] },
      isBlocked: false
    }).select('_id name role email');

    res.json({ success: true, tables: populatedTables.length ? populatedTables : tables, waiters });
  } catch (error) {
    next(error);
  }
};

// @desc    Save table floor-plan layout coordinates, waiter & QR token rotation
// @route   PATCH /api/ops/tables/:id/floor-plan
exports.updateTableFloorPlan = async (req, res, next) => {
  try {
    const table = await DiningTable.findOne({ _id: req.params.id, ...scopeByTenant(req) });
    if (!table) {
      return res.status(404).json({ success: false, message: 'Dining table not found' });
    }

    const { floorPlan, section, capacity, label, assignedWaiter, qrEnabled, regenerateQr } = req.body;
    if (floorPlan && typeof floorPlan === 'object') {
      table.floorPlan = {
        x: Math.min(95, Math.max(0, Number(floorPlan.x ?? table.floorPlan?.x ?? 10))),
        y: Math.min(95, Math.max(0, Number(floorPlan.y ?? table.floorPlan?.y ?? 10))),
        width: Math.min(40, Math.max(6, Number(floorPlan.width ?? table.floorPlan?.width ?? 14))),
        height: Math.min(40, Math.max(6, Number(floorPlan.height ?? table.floorPlan?.height ?? 16))),
        shape: ['square', 'round', 'rect'].includes(floorPlan.shape)
          ? floorPlan.shape
          : table.floorPlan?.shape || 'square'
      };
    }
    if (section) table.section = section;
    if (capacity !== undefined) table.capacity = Math.max(1, Number(capacity) || 4);
    if (label !== undefined) table.label = label;
    if (assignedWaiter !== undefined) table.assignedWaiter = assignedWaiter || null;
    if (typeof qrEnabled === 'boolean') table.qrEnabled = qrEnabled;
    if (regenerateQr) {
      const cleanNum = String(table.tableNumber || 'tbl').toLowerCase().replace(/[^a-z0-9]/g, '');
      table.qrToken = `ac-${cleanNum}-${crypto.randomBytes(4).toString('hex')}`;
    }

    await table.save();

    const io = req.app.get('io');
    if (io) io.to('admin').to('kitchen_staff').emit('table:updated', table);

    res.json({ success: true, table });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate downloadable SVG & PNG QR code for a dining table
// @route   GET /api/ops/tables/:id/qr
exports.getTableQrAssets = async (req, res, next) => {
  try {
    const table = await DiningTable.findOne({ _id: req.params.id, ...scopeByTenant(req) }).populate(
      'branchId',
      'name code address'
    );
    if (!table) {
      return res.status(404).json({ success: false, message: 'Dining table not found' });
    }
    if (!table.qrToken) {
      const cleanNum = String(table.tableNumber || 'tbl').toLowerCase().replace(/[^a-z0-9]/g, '');
      table.qrToken = `ac-${cleanNum}-${crypto.randomBytes(4).toString('hex')}`;
      await table.save();
    }

    const origin = (process.env.FRONTEND_URL || req.headers.origin || 'http://localhost:5173')
      .split(',')[0]
      .trim()
      .replace(/\/$/, '');
    const qrUrl = `${origin}/qr/${table.qrToken}`;

    const [svg, pngDataUrl] = await Promise.all([
      QRCode.toString(qrUrl, { type: 'svg', margin: 2, width: 320 }),
      QRCode.toDataURL(qrUrl, { margin: 2, width: 512 })
    ]);

    res.json({
      success: true,
      qrUrl,
      qrToken: table.qrToken,
      qrEnabled: table.qrEnabled !== false,
      tableNumber: table.tableNumber,
      branch: table.branchId || null,
      svg,
      pngDataUrl
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Public QR Table Info + Branch + Active Orders + Active Dine-in Menu
// @route   GET /api/ops/qr/table/:qrToken
exports.getQrTableMenu = async (req, res, next) => {
  try {
    const table = await DiningTable.findOne({ qrToken: req.params.qrToken, qrEnabled: true })
      .populate('currentOrderId', 'orderNumber totalPrice orderStatus paymentStatus orderItems createdAt')
      .populate('branchId', 'name code address city phone openingHours');

    if (!table) {
      return res.status(404).json({ success: false, message: 'QR table menu code is invalid or disabled' });
    }

    const tenantFilter = table.tenantId ? { tenantId: table.tenantId } : {};
    const tableOrderIds = Array.from(
      new Set([
        ...(table.activeOrderIds || []).map((id) => id.toString()),
        ...(table.currentOrderId?._id ? [table.currentOrderId._id.toString()] : [])
      ])
    );

    const [categories, products, setting, activeOrders] = await Promise.all([
      Category.find({ ...tenantFilter, isActive: true }).sort({ displayOrder: 1 }).lean(),
      Product.find({ ...tenantFilter, isAvailable: true })
        .populate('category', 'name slug')
        .sort({ isBestSeller: -1, rating: -1 })
        .lean(),
      Setting.findOne(tenantFilter).lean(),
      tableOrderIds.length > 0
        ? Order.find({ _id: { $in: tableOrderIds } })
            .select('orderNumber orderStatus paymentStatus totalPrice itemsPrice taxPrice orderItems createdAt trackingToken')
            .sort({ createdAt: -1 })
            .lean()
        : Promise.resolve([])
    ]);

    const origin = (process.env.FRONTEND_URL || req.headers.origin || 'http://localhost:5173')
      .split(',')[0]
      .trim()
      .replace(/\/$/, '');
    const qrSvg = await QRCode.toString(`${origin}/qr/${table.qrToken}`, { type: 'svg', margin: 1, width: 160 });

    const defaultBranch =
      table.branchId ||
      (await Branch.findOne({ ...tenantFilter, isActive: true }).select('name code address city phone').lean());

    res.json({
      success: true,
      table: {
        _id: table._id,
        tableNumber: table.tableNumber,
        label: table.label,
        section: table.section,
        capacity: table.capacity,
        status: table.status,
        qrToken: table.qrToken,
        qrSvg,
        branch: defaultBranch || null,
        currentOrder: table.currentOrderId || null,
        activeOrders
      },
      restaurant: {
        name: setting?.restaurantName || 'ASIA CAFE',
        currency: setting?.currency || 'PKR',
        taxPercent: setting?.taxPercentage ?? setting?.taxPercent ?? 15
      },
      categories,
      products
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Live status of multiple orders placed on the scanned QR table
// @route   GET /api/ops/qr/orders/:qrToken
exports.getQrTableOrders = async (req, res, next) => {
  try {
    const table = await DiningTable.findOne({ qrToken: req.params.qrToken, qrEnabled: true });
    if (!table) {
      return res.status(404).json({ success: false, message: 'QR table code is invalid or disabled' });
    }
    const ids = Array.from(
      new Set([
        ...(table.activeOrderIds || []).map((id) => id.toString()),
        ...(table.currentOrderId ? [table.currentOrderId.toString()] : [])
      ])
    );
    const orders = ids.length
      ? await Order.find({ _id: { $in: ids } })
          .select('orderNumber orderStatus paymentStatus totalPrice itemsPrice taxPrice orderItems createdAt trackingToken')
          .sort({ createdAt: -1 })
          .lean()
      : [];
    res.json({ success: true, tableNumber: table.tableNumber, orders });
  } catch (error) {
    next(error);
  }
};

// @desc    Place self-service QR Table Order (server integer paisa calculation + multi-order table support + KDS sync)
// @route   POST /api/ops/qr/order
exports.createQrTableOrder = async (req, res, next) => {
  try {
    const {
      qrToken,
      orderItems = [],
      customerName = 'Table Guest',
      customerPhone = '03000000000',
      customerEmail = 'table-guest@asiacafe.pk',
      paymentMethod = 'Cash on Delivery',
      tableId,
      tableNumber
    } = req.body;

    if (!qrToken) {
      return res.status(400).json({ success: false, message: 'qrToken is required' });
    }
    if (!Array.isArray(orderItems) || orderItems.length === 0) {
      return res.status(400).json({ success: false, message: 'Please add at least one dish to order' });
    }

    const table = await DiningTable.findOne({ qrToken, qrEnabled: true });
    if (!table) {
      return res.status(404).json({ success: false, message: 'QR table code is invalid or disabled' });
    }

    // Prevent unauthorized table reassignment via forged tableId or tableNumber fields
    if (
      (tableId && String(tableId) !== table._id.toString()) ||
      (tableNumber && String(tableNumber).trim().toUpperCase() !== String(table.tableNumber).toUpperCase())
    ) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized table reassignment blocked: order must belong to the scanned QR table.'
      });
    }

    const tenantFilter = table.tenantId ? { tenantId: table.tenantId } : {};
    let setting = await Setting.findOne(tenantFilter);
    if (!setting) setting = await Setting.create(tenantFilter);

    const { itemsPaisa, validatedOrderItems } = await buildValidatedTableItems(orderItems);
    const taxPaisa = calcPercentPaisa(itemsPaisa, setting.taxPercentage ?? setting.taxPercent ?? 15);
    const totalPaisa = itemsPaisa + taxPaisa;

    const order = await Order.create({
      tenantId: table.tenantId || null,
      branchId: table.branchId || null,
      user: req.user?._id || null,
      orderType: 'dine-in',
      orderSource: 'qr',
      fulfillmentType: 'Dine-in',
      tableNumber: table.tableNumber,
      orderItems: validatedOrderItems,
      customerInfo: {
        name: customerName || `Table ${table.tableNumber} Guest`,
        phone: customerPhone || '03000000000',
        email: customerEmail || 'table-guest@asiacafe.pk'
      },
      paymentMethod: ['Cash on Delivery', 'Cash at Counter', 'Online Payment'].includes(paymentMethod)
        ? paymentMethod
        : 'Cash on Delivery',
      itemsPrice: fromPaisa(itemsPaisa),
      taxPrice: fromPaisa(taxPaisa),
      shippingPrice: 0,
      discountPrice: 0,
      totalPrice: fromPaisa(totalPaisa),
      minorUnitSnapshot: {
        itemsPaisa,
        taxPaisa,
        shippingPaisa: 0,
        discountPaisa: 0,
        loyaltyDiscountPaisa: 0,
        giftCardDiscountPaisa: 0,
        totalPaisa
      },
      orderStatus: 'Order Confirmed',
      paymentStatus: 'Pending',
      estimatedDeliveryTime: '15-20 mins'
    });

    table.status = 'occupied';
    table.currentOrderId = order._id;
    table.activeOrderIds = Array.from(
      new Set([...(table.activeOrderIds || []).map((id) => id.toString()), order._id.toString()])
    );
    await table.save();

    const io = req.app.get('io');
    await deductInventoryForOrder(order, req.user?._id || null, io);

    if (io) {
      io.to('admin').to('kitchen_staff').emit('order:new', order);
      io.to('admin').to('kitchen_staff').emit('order:created', order);
      io.to('admin').to('kitchen_staff').emit('table:updated', table);
      io.to(`table:${table.qrToken}`).emit('table:order-created', order);
    }

    res.status(201).json({
      success: true,
      order,
      table
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
};

// ==========================================
// 1B. SELF-SERVICE ORDERING KIOSK (/kiosk)
// ==========================================

// @desc    Public Kiosk catalog, 16 categories, tables, meal slots & kiosk settings
// @route   GET /api/ops/kiosk/catalog
exports.getKioskCatalog = async (req, res, next) => {
  try {
    const filter = scopeByTenant(req);
    let setting = await Setting.findOne(filter);
    if (!setting) setting = await Setting.create(filter);

    const kioskSettings = {
      enabled: setting.kioskSettings?.enabled !== false,
      idleTimeoutSeconds: setting.kioskSettings?.idleTimeoutSeconds ?? 90,
      autoResetSeconds: setting.kioskSettings?.autoResetSeconds ?? 12,
      allowDineIn: setting.kioskSettings?.allowDineIn !== false,
      allowTakeaway: setting.kioskSettings?.allowTakeaway !== false,
      allowCashAtCounter: setting.kioskSettings?.allowCashAtCounter !== false,
      allowOnlinePayment: setting.kioskSettings?.allowOnlinePayment !== false,
      requireTableForDineIn: setting.kioskSettings?.requireTableForDineIn !== false,
      welcomeTitle: setting.kioskSettings?.welcomeTitle || 'Order Fresh at Touch Kiosk',
      welcomeSubtitle:
        setting.kioskSettings?.welcomeSubtitle ||
        'Browse all 16 categories, customize your meal, and get an instant kitchen token!'
    };

    // Ensure dining tables exist for Kiosk dine-in selection
    let tables = await DiningTable.find(filter).sort({ tableNumber: 1 }).lean();
    if (tables.length === 0) {
      const captured = { json: (p) => { tables = p?.tables || []; } };
      await getTables(req, captured, () => {});
    }

    const [categories, products, branches] = await Promise.all([
      Category.find({ ...filter, isActive: true }).sort({ displayOrder: 1 }).lean(),
      Product.find({ ...filter, isAvailable: true, stockQuantity: { $gt: 0 } })
        .populate('category', 'name slug')
        .sort({ isBestSeller: -1, rating: -1 })
        .lean(),
      Branch.find({ ...filter, isActive: true }).select('_id name code city address').lean()
    ]);

    const mainSlugs = new Set(['burgers', 'pizza', 'fried-chicken', 'sandwiches', 'shawarma', 'bbq', 'pasta', 'rice-and-biryani']);
    const sideSlugs = new Set(['french-fries', 'snacks']);
    const drinkSlugs = new Set(['cold-drinks', 'fresh-juices', 'coffee-and-tea']);
    const dessertSlugs = new Set(['desserts', 'ice-cream']);
    const mealDeals = { mains: [], sides: [], drinks: [], desserts: [] };
    for (const p of products) {
      const s = p.category?.slug || '';
      if (mainSlugs.has(s) && mealDeals.mains.length < 16) mealDeals.mains.push(p);
      else if (sideSlugs.has(s) && mealDeals.sides.length < 12) mealDeals.sides.push(p);
      else if (drinkSlugs.has(s) && mealDeals.drinks.length < 12) mealDeals.drinks.push(p);
      else if (dessertSlugs.has(s) && mealDeals.desserts.length < 12) mealDeals.desserts.push(p);
    }

    const providers = listProviderConfigs();
    res.json({
      success: true,
      kioskSettings,
      restaurant: {
        name: setting.restaurantName || 'ASIA CAFE',
        tagline: setting.tagline || 'Delicious Food, Delivered Fresh!',
        currency: setting.currency || 'Rs.',
        taxPercent: setting.taxPercentage ?? 15,
        phone: setting.phone || '',
        address: setting.address || ''
      },
      categories,
      products,
      tables,
      branches,
      mealDeals,
      paymentConfig: {
        activeProvider: setting.activePaymentProvider || 'none',
        anyOnlineConfigured: providers.some((p) => p.configured),
        providers
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create Self-Service Kiosk Order (Dine-in or Takeaway, server integer paisas & instant KDS route)
// @route   POST /api/ops/kiosk/orders
exports.createKioskOrder = async (req, res, next) => {
  try {
    const {
      orderItems = [],
      orderType = 'dine-in',
      tableId = null,
      branchId = null,
      customerName = 'Kiosk Guest',
      customerPhone = '03000000000',
      paymentMethod = 'Cash at Counter'
    } = req.body;

    const filter = scopeByTenant(req);
    let setting = await Setting.findOne(filter);
    if (!setting) setting = await Setting.create(filter);

    if (setting.kioskSettings?.enabled === false) {
      return res.status(403).json({
        success: false,
        message: 'Self-service kiosk ordering is currently disabled by administrator.'
      });
    }
    if (!['dine-in', 'pickup'].includes(orderType)) {
      return res.status(400).json({ success: false, message: 'Kiosk supports "dine-in" or "pickup" (takeaway)' });
    }
    if (orderType === 'dine-in' && setting.kioskSettings?.allowDineIn === false) {
      return res.status(400).json({ success: false, message: 'Dine-in kiosk orders are disabled' });
    }
    if (orderType === 'pickup' && setting.kioskSettings?.allowTakeaway === false) {
      return res.status(400).json({ success: false, message: 'Takeaway kiosk orders are disabled' });
    }
    if (!Array.isArray(orderItems) || orderItems.length === 0) {
      return res.status(400).json({ success: false, message: 'Please select at least one item' });
    }

    let selectedTable = null;
    if (orderType === 'dine-in') {
      if (tableId) {
        selectedTable = await DiningTable.findById(tableId);
        if (!selectedTable) {
          return res.status(404).json({ success: false, message: 'Selected dining table not found' });
        }
      } else if (setting.kioskSettings?.requireTableForDineIn !== false) {
        return res.status(400).json({ success: false, message: 'Please select a dining table for Dine-in' });
      }
    }

    const providers = listProviderConfigs();
    const anyOnlineConfigured = providers.some((p) => p.configured);
    if (paymentMethod === 'Online Payment' && !anyOnlineConfigured) {
      return res.status(400).json({
        success: false,
        message: 'Online payment gateway is not configured. Select Cash at Counter instead.'
      });
    }

    const { itemsPaisa, validatedOrderItems } = await buildValidatedTableItems(orderItems);
    const taxPaisa = calcPercentPaisa(itemsPaisa, setting.taxPercentage ?? 15);
    const totalPaisa = itemsPaisa + taxPaisa;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const kioskCount = await Order.countDocuments({
      orderSource: 'kiosk',
      createdAt: { $gte: todayStart }
    });
    const kioskToken = `K-${String(101 + kioskCount).padStart(3, '0')}`;

    const order = await Order.create({
      tenantId: req.tenantId || null,
      branchId: branchId || selectedTable?.branchId || null,
      user: req.user?._id || null,
      orderType,
      orderSource: 'kiosk',
      kioskToken,
      fulfillmentType: orderType === 'pickup' ? 'Self Pickup' : 'Dine-in',
      tableNumber: selectedTable ? selectedTable.tableNumber : '',
      orderItems: validatedOrderItems,
      customerInfo: {
        name: String(customerName || 'Kiosk Guest').slice(0, 60),
        phone: String(customerPhone || '03000000000').slice(0, 20),
        email: 'kiosk@asiacafe.pk'
      },
      paymentMethod: ['Cash at Counter', 'Online Payment'].includes(paymentMethod)
        ? paymentMethod
        : 'Cash at Counter',
      itemsPrice: fromPaisa(itemsPaisa),
      taxPrice: fromPaisa(taxPaisa),
      shippingPrice: 0,
      discountPrice: 0,
      totalPrice: fromPaisa(totalPaisa),
      minorUnitSnapshot: {
        itemsPaisa,
        taxPaisa,
        shippingPaisa: 0,
        discountPaisa: 0,
        loyaltyDiscountPaisa: 0,
        giftCardDiscountPaisa: 0,
        totalPaisa
      },
      orderStatus: 'Order Confirmed',
      paymentStatus: 'Pending',
      estimatedDeliveryTime: '12-18 mins',
      statusTimeline: [
        {
          previousStatus: '',
          status: 'Order Confirmed',
          timestamp: new Date(),
          updatedByName: 'Self-Service Kiosk',
          note: `Kiosk Token ${kioskToken} (${orderType === 'pickup' ? 'Takeaway' : `Table ${selectedTable?.tableNumber || 'Any'}`})`
        }
      ]
    });

    if (selectedTable) {
      selectedTable.status = 'occupied';
      selectedTable.currentOrderId = order._id;
      selectedTable.activeOrderIds = Array.from(
        new Set([...(selectedTable.activeOrderIds || []).map((id) => id.toString()), order._id.toString()])
      );
      await selectedTable.save();
    }

    const io = req.app.get('io');
    await deductInventoryForOrder(order, req.user?._id || null, io);

    if (io) {
      io.to('admin').to('kitchen_staff').emit('order:new', order);
      io.to('admin').to('kitchen_staff').emit('order:created', order);
      if (selectedTable) io.to('admin').to('kitchen_staff').emit('table:updated', selectedTable);
    }

    res.status(201).json({
      success: true,
      kioskToken,
      order,
      table: selectedTable
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
};

// ==========================================
// 2. WAITER MOBILE ORDERING INTERFACE
// ==========================================

// @desc    Get Waiter tables, active dine-in orders & menu summary
// @route   GET /api/ops/waiter/overview
exports.getWaiterOverview = async (req, res, next) => {
  try {
    const filter = scopeByTenant(req);
    const [tables, activeOrders, products] = await Promise.all([
      DiningTable.find(filter)
        .populate('currentOrderId', 'orderNumber totalPrice orderStatus paymentStatus orderItems')
        .sort({ tableNumber: 1 }),
      Order.find({
        ...filter,
        orderType: 'dine-in',
        orderStatus: { $nin: ['Completed', 'Delivered', 'Picked Up', 'Cancelled', 'Rejected'] }
      })
        .sort({ createdAt: -1 })
        .limit(40),
      Product.find({ ...filter, isAvailable: true })
        .populate('category', 'name slug')
        .sort({ isBestSeller: -1, name: 1 })
        .lean()
    ]);

    res.json({ success: true, tables, activeOrders, products });
  } catch (error) {
    next(error);
  }
};

// @desc    Create Dine-in Table Order directly from Waiter Mobile Portal
// @route   POST /api/ops/waiter/orders
exports.createWaiterOrder = async (req, res, next) => {
  try {
    const {
      tableId,
      orderItems = [],
      customerName = 'Dine-in Guest',
      priority = 'Normal',
      notes = ''
    } = req.body;

    if (!tableId || !Array.isArray(orderItems) || orderItems.length === 0) {
      return res.status(400).json({ success: false, message: 'tableId and orderItems are required' });
    }

    const table = await DiningTable.findOne({ _id: tableId, ...scopeByTenant(req) });
    if (!table) {
      return res.status(404).json({ success: false, message: 'Dining table not found' });
    }

    let setting = await Setting.findOne(scopeByTenant(req));
    if (!setting) setting = await Setting.create({ tenantId: req.tenantId || null });

    const { itemsPaisa, validatedOrderItems } = await buildValidatedTableItems(orderItems);
    const taxPaisa = calcPercentPaisa(itemsPaisa, setting.taxPercentage ?? setting.taxPercent ?? 15);
    const totalPaisa = itemsPaisa + taxPaisa;

    const order = await Order.create({
      tenantId: req.tenantId || null,
      branchId: table.branchId || req.user.branchId || null,
      user: null,
      orderType: 'dine-in',
      orderSource: 'waiter',
      fulfillmentType: 'Dine-in',
      tableNumber: table.tableNumber,
      orderItems: validatedOrderItems,
      customerInfo: {
        name: customerName || `Table ${table.tableNumber}`,
        phone: '03000000000',
        email: 'dinein@asiacafe.pk'
      },
      paymentMethod: 'POS Cash',
      priority: ['Normal', 'High', 'VIP'].includes(priority) ? priority : 'Normal',
      itemsPrice: fromPaisa(itemsPaisa),
      taxPrice: fromPaisa(taxPaisa),
      shippingPrice: 0,
      totalPrice: fromPaisa(totalPaisa),
      minorUnitSnapshot: {
        itemsPaisa,
        taxPaisa,
        shippingPaisa: 0,
        discountPaisa: 0,
        loyaltyDiscountPaisa: 0,
        giftCardDiscountPaisa: 0,
        totalPaisa
      },
      orderStatus: 'Order Confirmed',
      paymentStatus: 'Pending',
      statusTimeline: [
        {
          previousStatus: '',
          status: 'Order Confirmed',
          timestamp: new Date(),
          updatedBy: req.user._id,
          updatedByName: req.user.name,
          note: `Waiter order (${req.user.name})${notes ? `: ${notes}` : ''}`
        }
      ]
    });

    table.status = 'occupied';
    table.currentOrderId = order._id;
    table.activeOrderIds = Array.from(
      new Set([...(table.activeOrderIds || []).map((id) => id.toString()), order._id.toString()])
    );
    table.assignedWaiter = req.user._id;
    await table.save();

    const io = req.app.get('io');
    await deductInventoryForOrder(order, req.user._id, io);

    if (io) {
      io.to('admin').to('kitchen_staff').emit('order:new', order);
      io.to('admin').to('kitchen_staff').emit('order:created', order);
      io.to('admin').to('kitchen_staff').emit('table:updated', table);
    }

    await recordAudit({
      req,
      action: 'WAITER_ORDER_CREATED',
      entityType: 'Order',
      entityId: order._id,
      updatedValues: { tableNumber: table.tableNumber, totalPKR: order.totalPrice }
    });

    res.status(201).json({ success: true, order, table });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    next(error);
  }
};

// ==========================================
// 3. KITCHEN STATION WORKLOAD & 7-STATION ROUTING
// ==========================================

// @desc    Get auto-prioritized Kitchen queue + 7-station workload balancing metrics
// @route   GET /api/ops/kitchen/queue
exports.getPrioritizedKitchenQueue = async (req, res, next) => {
  try {
    const activeStatuses = [
      'Order Placed',
      'Placed',
      'Order Confirmed',
      'Confirmed',
      'Preparing',
      'Preparing Food',
      'Ready',
      'Ready for Pickup',
      'Ready for Delivery'
    ];
    const orders = await Order.find({
      ...scopeByTenant(req),
      orderStatus: { $in: activeStatuses }
    })
      .sort({ createdAt: 1 })
      .lean();

    const nowMs = Date.now();
    const stationStats = {};
    for (const st of KITCHEN_STATIONS) {
      stationStats[st] = {
        activeTickets: 0,
        itemUnits: 0,
        pendingItems: 0,
        preparingItems: 0,
        readyItems: 0,
        totalWaitMins: 0
      };
    }

    const prioritizedOrders = orders
      .map((order) => {
        const ageMins = Math.max(0, Math.floor((nowMs - new Date(order.createdAt).getTime()) / 60000));
        const priorityScore = computeOrderPriorityScore(order, nowMs);
        const matchedStations = new Set();

        const enrichedItems = (order.orderItems || []).map((item) => {
          const st = item.kitchenStation || resolveKitchenStation(item.name);
          const prepStatus = item.prepStatus || 'Pending';
          matchedStations.add(st);
          if (stationStats[st]) {
            stationStats[st].itemUnits += Number(item.quantity) || 1;
            if (prepStatus === 'Ready') stationStats[st].readyItems += 1;
            else if (prepStatus === 'Preparing') stationStats[st].preparingItems += 1;
            else stationStats[st].pendingItems += 1;
          }
          return {
            ...item,
            kitchenStation: st,
            prepStatus
          };
        });

        for (const st of matchedStations) {
          if (stationStats[st]) {
            stationStats[st].activeTickets += 1;
            stationStats[st].totalWaitMins += ageMins;
          }
        }

        const stationSummary = summarizeOrderStations({ orderItems: enrichedItems });

        return {
          ...order,
          orderItems: enrichedItems,
          priorityScore,
          elapsedMinutes: ageMins,
          stations: Array.from(matchedStations),
          stationSummary
        };
      })
      .sort((a, b) => b.priorityScore - a.priorityScore);

    const workload = KITCHEN_STATIONS.map((station) => {
      const st = stationStats[station];
      const avgWaitMinutes = st.activeTickets > 0 ? Math.round(st.totalWaitMins / st.activeTickets) : 0;
      const loadStatus =
        st.activeTickets >= 8 || avgWaitMinutes >= 15
          ? 'Overloaded'
          : st.activeTickets >= 4
          ? 'Busy'
          : 'Balanced';
      return {
        station,
        activeTickets: st.activeTickets,
        itemUnits: st.itemUnits,
        pendingItems: st.pendingItems,
        preparingItems: st.preparingItems,
        readyItems: st.readyItems,
        avgWaitMinutes,
        loadStatus
      };
    });

    const busiest = [...workload].sort((a, b) => b.activeTickets - a.activeTickets)[0];
    const balancingRecommendation =
      busiest && busiest.loadStatus === 'Overloaded'
        ? `Reallocate prep helper toward ${busiest.station} (${busiest.activeTickets} active tickets)`
        : 'All 7 kitchen stations within balanced workload capacity';

    res.json({
      success: true,
      stations: KITCHEN_STATIONS,
      orders: prioritizedOrders,
      workload,
      balancingRecommendation
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark an individual order item as Pending / Preparing / Ready & auto-combine completed station items
// @route   PATCH /api/ops/kitchen/orders/:orderId/items/:itemId/status
exports.updateKitchenItemStatus = async (req, res, next) => {
  try {
    const { prepStatus } = req.body;
    if (!['Pending', 'Preparing', 'Ready'].includes(prepStatus)) {
      return res.status(400).json({ success: false, message: 'prepStatus must be Pending, Preparing, or Ready' });
    }

    const order = await Order.findOne({ _id: req.params.orderId, ...scopeByTenant(req) });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const targetItem = order.orderItems.id(req.params.itemId);
    if (!targetItem) {
      return res.status(404).json({ success: false, message: 'Order item not found' });
    }

    targetItem.prepStatus = prepStatus;
    if (!targetItem.kitchenStation) {
      targetItem.kitchenStation = resolveKitchenStation(targetItem.name);
    }
    if (prepStatus === 'Preparing' && !targetItem.prepStartedAt) {
      targetItem.prepStartedAt = new Date();
    }
    if (prepStatus === 'Ready') {
      if (!targetItem.prepStartedAt) targetItem.prepStartedAt = new Date();
      targetItem.prepCompletedAt = new Date();
    }

    const summary = summarizeOrderStations(order);
    const prevOrderStatus = order.orderStatus;

    if (summary.allReady) {
      const targetOrderStatus = order.orderType === 'delivery' ? 'Ready for Delivery' : 'Ready for Pickup';
      if (order.orderStatus !== targetOrderStatus) {
        order.orderStatus = targetOrderStatus;
        order.statusTimeline.push({
          previousStatus: prevOrderStatus,
          status: targetOrderStatus,
          timestamp: new Date(),
          updatedBy: req.user._id,
          updatedByName: req.user.name,
          note: `All kitchen stations completed (${summary.readyItems}/${summary.totalItems}); station items combined into ready order.`
        });
      }
    } else if (
      (prepStatus === 'Preparing' || summary.preparingItems > 0 || summary.readyItems > 0) &&
      ['Order Placed', 'Placed', 'Order Confirmed', 'Confirmed'].includes(order.orderStatus)
    ) {
      order.orderStatus = 'Preparing';
      order.statusTimeline.push({
        previousStatus: prevOrderStatus,
        status: 'Preparing',
        timestamp: new Date(),
        updatedBy: req.user._id,
        updatedByName: req.user.name,
        note: `${targetItem.kitchenStation} started preparing ${targetItem.name}`
      });
    }

    await order.save();

    const io = req.app.get('io');
    if (io) {
      const evt = {
        orderId: order._id,
        orderNumber: order.orderNumber,
        orderStatus: order.orderStatus,
        statusTimeline: order.statusTimeline,
        itemId: targetItem._id,
        prepStatus: targetItem.prepStatus,
        kitchenStation: targetItem.kitchenStation,
        stationSummary: summary
      };
      io.to('kitchen_staff').to('admin').emit('kitchen:item-updated', evt);
      io.to('kitchen_staff').to('admin').emit('order:updated', evt);
      io.to(`order:${order.orderNumber}`).emit('order:updated', evt);
      if (order.user) io.to(`user:${order.user.toString()}`).emit('order:updated', evt);
    }

    res.json({
      success: true,
      order,
      item: targetItem,
      stationSummary: summary,
      combinedReady: summary.allReady
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 4. RECIPE VERSIONING & INGREDIENT SUBSTITUTIONS
// ==========================================

// @desc    List recipes with ingredient substitutions & version numbers
// @route   GET /api/ops/recipes
exports.getRecipesOverview = async (req, res, next) => {
  try {
    const products = await Product.find(scopeByTenant(req))
      .populate('category', 'name slug')
      .populate('inventoryRecipe.inventoryItem', 'name sku quantity unit')
      .select('name slug sku ingredients inventoryRecipe substitutions recipeVersion price')
      .sort({ name: 1 })
      .limit(200);

    res.json({ success: true, products });
  } catch (error) {
    next(error);
  }
};

// @desc    Update product recipe/substitutions and save immutable RecipeVersion snapshot
// @route   PUT /api/ops/recipes/:productId
exports.updateProductRecipe = async (req, res, next) => {
  try {
    const product = await Product.findOne({ _id: req.params.productId, ...scopeByTenant(req) });
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const { ingredients, inventoryRecipe, substitutions, prepNotes = '', changeSummary = 'Recipe updated' } = req.body;

    // Ensure initial version snapshot exists before advancing
    const existingVersionsCount = await RecipeVersion.countDocuments({ product: product._id });
    if (existingVersionsCount === 0) {
      await RecipeVersion.create({
        tenantId: req.tenantId || null,
        product: product._id,
        versionNumber: product.recipeVersion || 1,
        ingredients: product.ingredients || [],
        inventoryRecipe: product.inventoryRecipe || [],
        substitutions: product.substitutions || [],
        changeSummary: 'Initial baseline recipe snapshot',
        changedBy: req.user._id
      });
    }

    if (Array.isArray(ingredients)) product.ingredients = ingredients;
    if (Array.isArray(inventoryRecipe)) product.inventoryRecipe = inventoryRecipe;
    if (Array.isArray(substitutions)) {
      product.substitutions = substitutions.map((s) => ({
        originalIngredient: s.originalIngredient,
        substituteIngredient: s.substituteIngredient,
        extraPricePaisa: Math.max(0, Number(s.extraPricePaisa ?? toPaisa(s.extraPricePKR || 0))),
        note: s.note || '',
        isAvailable: s.isAvailable !== false
      }));
    }

    const nextVersion = (product.recipeVersion || 1) + 1;
    product.recipeVersion = nextVersion;
    await product.save();

    const version = await RecipeVersion.create({
      tenantId: req.tenantId || null,
      product: product._id,
      versionNumber: nextVersion,
      ingredients: product.ingredients,
      inventoryRecipe: product.inventoryRecipe,
      substitutions: product.substitutions,
      prepNotes,
      changeSummary,
      changedBy: req.user._id
    });

    await recordAudit({
      req,
      action: 'RECIPE_VERSION_CREATED',
      entityType: 'Product',
      entityId: product._id,
      updatedValues: { versionNumber: nextVersion, changeSummary }
    });

    res.json({ success: true, product, version });
  } catch (error) {
    next(error);
  }
};

// @desc    Get immutable version history for a dish recipe
// @route   GET /api/ops/recipes/:productId/versions
exports.getRecipeVersions = async (req, res, next) => {
  try {
    const versions = await RecipeVersion.find({
      product: req.params.productId,
      ...scopeByTenant(req)
    })
      .populate('changedBy', 'name role')
      .sort({ versionNumber: -1 });
    res.json({ success: true, versions });
  } catch (error) {
    next(error);
  }
};

// @desc    Rollback a recipe to a prior immutable version (creates new rollback revision)
// @route   POST /api/ops/recipes/:productId/rollback/:versionNumber
exports.rollbackRecipeVersion = async (req, res, next) => {
  try {
    const product = await Product.findOne({ _id: req.params.productId, ...scopeByTenant(req) });
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    const target = await RecipeVersion.findOne({
      product: product._id,
      versionNumber: Number(req.params.versionNumber)
    });
    if (!target) {
      return res.status(404).json({ success: false, message: 'Target recipe version not found' });
    }

    product.ingredients = target.ingredients || [];
    product.inventoryRecipe = target.inventoryRecipe || [];
    product.substitutions = target.substitutions || [];
    product.recipeVersion = (product.recipeVersion || 1) + 1;
    await product.save();

    const newVer = await RecipeVersion.create({
      tenantId: req.tenantId || null,
      product: product._id,
      versionNumber: product.recipeVersion,
      ingredients: product.ingredients,
      inventoryRecipe: product.inventoryRecipe,
      substitutions: product.substitutions,
      changeSummary: `Rolled back to v${target.versionNumber}`,
      changedBy: req.user._id
    });

    res.json({ success: true, product, version: newVer });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 5. FOOD PREPARATION WASTE TRACKING
// ==========================================

// @desc    Get food prep waste logs & total cost summary
// @route   GET /api/ops/waste
exports.getWasteLogs = async (req, res, next) => {
  try {
    const logs = await PrepWasteLog.find(scopeByTenant(req))
      .populate('inventoryItem', 'name sku unit')
      .populate('product', 'name sku')
      .sort({ createdAt: -1 })
      .limit(100);
    const totalCostPaisa = logs.reduce((acc, l) => acc + (l.estimatedCostPaisa || 0), 0);
    res.json({
      success: true,
      logs,
      totalCostPaisa,
      totalCostPKR: fromPaisa(totalCostPaisa)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Record food prep waste (deducts inventory stock atomically when linked)
// @route   POST /api/ops/waste
exports.recordPrepWaste = async (req, res, next) => {
  try {
    const {
      inventoryItemId = null,
      productId = null,
      itemName,
      quantity,
      unit = 'pcs',
      reason = 'Prep Trim',
      station = 'Prep Line',
      estimatedCostPKR = 0,
      notes = ''
    } = req.body;

    const qtyNum = Number(quantity);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      return res.status(400).json({ success: false, message: 'Positive waste quantity is required' });
    }

    let resolvedName = String(itemName || '').trim();
    let costPaisa = Math.max(0, toPaisa(estimatedCostPKR || 0));
    let resolvedUnit = unit;

    if (inventoryItemId) {
      const inv = await Inventory.findOne({ _id: inventoryItemId, ...scopeByTenant(req) });
      if (!inv) {
        return res.status(404).json({ success: false, message: 'Inventory item not found' });
      }
      resolvedName = resolvedName || inv.name;
      resolvedUnit = inv.unit || resolvedUnit;
      if (costPaisa === 0 && inv.purchaseCost > 0) {
        costPaisa = toPaisa(inv.purchaseCost * qtyNum);
      }

      const prevQty = inv.quantity;
      const deducted = Math.min(prevQty, qtyNum);
      if (deducted > 0) {
        const updated = await Inventory.findOneAndUpdate(
          { _id: inv._id, quantity: { $gte: deducted } },
          {
            $inc: { quantity: -deducted },
            $push: {
              history: {
                type: 'adjustment',
                change: -deducted,
                previousQty: prevQty,
                newQty: prevQty - deducted,
                note: `Prep waste (${reason}): ${notes || resolvedName}`,
                updatedBy: req.user._id
              }
            }
          },
          { new: true }
        );
        if (updated) {
          await InventoryMovement.create({
            tenantId: req.tenantId || null,
            inventoryItem: inv._id,
            product: productId || null,
            type: reason === 'Spoilage' || reason === 'Expired' ? 'spoilage' : 'waste',
            change: -deducted,
            previousQty: prevQty,
            newQty: updated.quantity,
            unitCostPaisa: toPaisa(inv.purchaseCost || 0),
            reason: `Prep Waste [${reason}] ${notes}`.trim(),
            actor: req.user._id
          });
          await syncProductsForInventory(inv._id);
        }
      }
    }

    if (!resolvedName) {
      return res.status(400).json({ success: false, message: 'itemName or inventoryItemId is required' });
    }

    const log = await PrepWasteLog.create({
      tenantId: req.tenantId || null,
      branchId: req.user.branchId || null,
      inventoryItem: inventoryItemId || null,
      product: productId || null,
      itemName: resolvedName,
      quantity: qtyNum,
      unit: resolvedUnit,
      reason,
      station,
      estimatedCostPaisa: costPaisa,
      notes,
      recordedBy: req.user._id,
      recordedByName: req.user.name
    });

    res.status(201).json({ success: true, log });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 6. OPENING / CLOSING / DAILY CHECKLISTS
// ==========================================

// @desc    Get operational checklists
// @route   GET /api/ops/checklists
exports.getChecklists = async (req, res, next) => {
  try {
    const checklists = await OperationalChecklist.find(scopeByTenant(req))
      .sort({ shiftDate: -1, createdAt: -1 })
      .limit(50);
    res.json({ success: true, checklists });
  } catch (error) {
    next(error);
  }
};

// @desc    Create an Opening / Closing / Daily checklist
// @route   POST /api/ops/checklists
exports.createChecklist = async (req, res, next) => {
  try {
    const {
      title,
      checklistType = 'Opening',
      station = 'All Stations',
      shiftDate = new Date().toISOString().split('T')[0],
      items = []
    } = req.body;

    const rawItems =
      Array.isArray(items) && items.length > 0
        ? items
        : DEFAULT_CHECKLIST_ITEMS[checklistType] || DEFAULT_CHECKLIST_ITEMS.Opening;

    const normalizedItems = rawItems.map((it) =>
      typeof it === 'string' ? { label: it, completed: false } : { label: it.label, completed: Boolean(it.completed) }
    );

    const checklist = await OperationalChecklist.create({
      tenantId: req.tenantId || null,
      branchId: req.user.branchId || null,
      title: title || `${checklistType} Checklist (${shiftDate})`,
      checklistType,
      station,
      shiftDate,
      items: normalizedItems,
      createdBy: req.user._id
    });

    res.status(201).json({ success: true, checklist });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle an operational checklist task item
// @route   PATCH /api/ops/checklists/:id/toggle
exports.toggleChecklistItem = async (req, res, next) => {
  try {
    const { itemId, completed, note } = req.body;
    const checklist = await OperationalChecklist.findOne({ _id: req.params.id, ...scopeByTenant(req) });
    if (!checklist) {
      return res.status(404).json({ success: false, message: 'Checklist not found' });
    }
    const item = checklist.items.id(itemId);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Checklist item not found' });
    }
    item.completed = completed !== undefined ? Boolean(completed) : !item.completed;
    item.completedBy = item.completed ? req.user._id : null;
    item.completedByName = item.completed ? req.user.name : '';
    item.completedAt = item.completed ? new Date() : null;
    if (note !== undefined) item.note = note;

    await checklist.save();
    res.json({ success: true, checklist });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 7. EQUIPMENT MAINTENANCE SCHEDULING
// ==========================================

// @desc    Get equipment maintenance schedule with live Overdue check
// @route   GET /api/ops/equipment
exports.getEquipmentSchedule = async (req, res, next) => {
  try {
    const list = await EquipmentMaintenance.find(scopeByTenant(req)).sort({ nextDueDate: 1 });
    const now = Date.now();
    const enriched = [];
    for (const eq of list) {
      if (eq.status === 'Scheduled' && new Date(eq.nextDueDate).getTime() < now) {
        eq.status = 'Overdue';
        await eq.save();
      }
      enriched.push(eq);
    }
    res.json({ success: true, equipment: enriched });
  } catch (error) {
    next(error);
  }
};

// @desc    Create equipment maintenance schedule entry
// @route   POST /api/ops/equipment
exports.createEquipmentSchedule = async (req, res, next) => {
  try {
    const {
      equipmentName,
      station = 'Main Kitchen',
      serialNumber = '',
      maintenanceType = 'Preventive',
      intervalDays = 30,
      nextDueDate,
      estimatedCostPKR = 0,
      technicianName = '',
      notes = ''
    } = req.body;

    if (!equipmentName || !nextDueDate) {
      return res.status(400).json({ success: false, message: 'equipmentName and nextDueDate are required' });
    }

    const due = new Date(nextDueDate);
    const eq = await EquipmentMaintenance.create({
      tenantId: req.tenantId || null,
      branchId: req.user.branchId || null,
      equipmentName,
      station,
      serialNumber,
      maintenanceType,
      intervalDays: Math.max(1, Number(intervalDays) || 30),
      nextDueDate: due,
      estimatedCostPaisa: Math.max(0, toPaisa(estimatedCostPKR || 0)),
      status: due.getTime() < Date.now() ? 'Overdue' : 'Scheduled',
      technicianName,
      notes
    });

    res.status(201).json({ success: true, equipment: eq });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark equipment service completed and schedule next interval cycle
// @route   PATCH /api/ops/equipment/:id/complete
exports.completeEquipmentMaintenance = async (req, res, next) => {
  try {
    const eq = await EquipmentMaintenance.findOne({ _id: req.params.id, ...scopeByTenant(req) });
    if (!eq) {
      return res.status(404).json({ success: false, message: 'Equipment schedule not found' });
    }
    const { notes = '', technicianName } = req.body;
    const now = new Date();
    eq.lastServicedAt = now;
    eq.nextDueDate = new Date(now.getTime() + (eq.intervalDays || 30) * 24 * 60 * 60 * 1000);
    eq.status = 'Scheduled';
    if (technicianName) eq.technicianName = technicianName;
    if (notes) eq.notes = notes;
    await eq.save();

    res.json({ success: true, equipment: eq });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// 8. AUTOMATIC SHIFT HANDOVER REPORTS
// ==========================================

// @desc    List persisted shift handover reports
// @route   GET /api/ops/handover
exports.getShiftHandovers = async (req, res, next) => {
  try {
    const handovers = await ShiftHandover.find(scopeByTenant(req))
      .sort({ createdAt: -1 })
      .limit(30);
    res.json({ success: true, handovers });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate & persist automated shift handover report from live DB metrics
// @route   POST /api/ops/handover/generate
exports.generateShiftHandover = async (req, res, next) => {
  try {
    const {
      shiftLabel = 'Current Shift',
      shiftDate = new Date().toISOString().split('T')[0],
      handoverNotes = ''
    } = req.body;

    const filter = scopeByTenant(req);
    const startOfDay = new Date(`${shiftDate}T00:00:00.000Z`);
    const endOfDay = new Date(`${shiftDate}T23:59:59.999Z`);

    const [orders, session, wasteLogs, checklists, equipment] = await Promise.all([
      Order.find({ ...filter, createdAt: { $gte: startOfDay, $lte: endOfDay } }).lean(),
      CashierSession.findOne(filter).sort({ openedAt: -1 }).lean(),
      PrepWasteLog.find({ ...filter, createdAt: { $gte: startOfDay, $lte: endOfDay } }).lean(),
      OperationalChecklist.find({ ...filter, shiftDate }).lean(),
      EquipmentMaintenance.find(filter).lean()
    ]);

    const activeKitchenStatuses = ['Order Placed', 'Placed', 'Order Confirmed', 'Confirmed', 'Preparing', 'Preparing Food'];
    const completedStatuses = ['Delivered', 'Picked Up', 'Completed'];

    const grossSalesPaisa = orders
      .filter((o) => !['Cancelled', 'Rejected'].includes(o.orderStatus))
      .reduce((acc, o) => acc + (o.minorUnitSnapshot?.totalPaisa || toPaisa(o.totalPrice || 0)), 0);

    const wasteCostPaisa = wasteLogs.reduce((acc, w) => acc + (w.estimatedCostPaisa || 0), 0);
    const nowMs = Date.now();
    const overdueEquipmentCount = equipment.filter(
      (e) => e.status === 'Overdue' || (e.status === 'Scheduled' && new Date(e.nextDueDate).getTime() < nowMs)
    ).length;

    const handover = await ShiftHandover.create({
      tenantId: req.tenantId || null,
      branchId: req.user.branchId || null,
      shiftLabel,
      shiftDate,
      cashierSessionId: session?._id || null,
      metrics: {
        ordersCount: orders.length,
        completedOrdersCount: orders.filter((o) => completedStatuses.includes(o.orderStatus)).length,
        pendingKitchenCount: orders.filter((o) => activeKitchenStatuses.includes(o.orderStatus)).length,
        grossSalesPaisa,
        cashSalesPaisa: session?.cashSalesPaisa || 0,
        cashVariancePaisa: session?.variancePaisa || 0,
        wasteEventsCount: wasteLogs.length,
        wasteCostPaisa,
        checklistsTotal: checklists.length,
        checklistsCompleted: checklists.filter((c) => c.status === 'Completed').length,
        overdueEquipmentCount
      },
      handoverNotes,
      generatedBy: req.user._id,
      generatedByName: req.user.name
    });

    await recordAudit({
      req,
      action: 'SHIFT_HANDOVER_GENERATED',
      entityType: 'ShiftHandover',
      entityId: handover._id,
      updatedValues: { shiftLabel, shiftDate, ordersCount: handover.metrics.ordersCount }
    });

    res.status(201).json({ success: true, handover });
  } catch (error) {
    next(error);
  }
};
