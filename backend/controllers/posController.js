const crypto = require('crypto');
const CashierSession = require('../models/CashierSession');
const DiningTable = require('../models/DiningTable');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Setting = require('../models/Setting');
const Payment = require('../models/Payment');
const Refund = require('../models/Refund');
const { toPaisa, fromPaisa, calcPercentPaisa, sumPaisa } = require('../utils/money');
const { deductInventoryForOrder, restoreInventoryForOrder } = require('../services/inventoryService');
const { recordAudit } = require('../services/auditService');
const { scopeByTenant } = require('../middleware/tenantMiddleware');
const { resolveKitchenStation } = require('../utils/kitchenRouting');

const DEFAULT_TABLES = [
  { tableNumber: 'T-01', label: 'Window 2-Top', section: 'Main Hall', capacity: 2, floorPlan: { x: 8, y: 12, width: 13, height: 15, shape: 'square' } },
  { tableNumber: 'T-02', label: 'Center Booth', section: 'Main Hall', capacity: 4, floorPlan: { x: 26, y: 12, width: 15, height: 16, shape: 'rect' } },
  { tableNumber: 'T-03', label: 'Center Booth 2', section: 'Main Hall', capacity: 4, floorPlan: { x: 46, y: 12, width: 15, height: 16, shape: 'rect' } },
  { tableNumber: 'T-04', label: 'Quick Bite Counter', section: 'Main Hall', capacity: 2, floorPlan: { x: 66, y: 12, width: 13, height: 15, shape: 'round' } },
  { tableNumber: 'T-05', label: 'Family Table 1', section: 'Family Lounge', capacity: 6, floorPlan: { x: 8, y: 40, width: 17, height: 18, shape: 'rect' } },
  { tableNumber: 'T-06', label: 'Family Table 2', section: 'Family Lounge', capacity: 6, floorPlan: { x: 30, y: 40, width: 17, height: 18, shape: 'rect' } },
  { tableNumber: 'T-07', label: 'Family Majlis', section: 'Family Lounge', capacity: 8, floorPlan: { x: 52, y: 40, width: 20, height: 18, shape: 'rect' } },
  { tableNumber: 'T-08', label: 'Garden Patio 1', section: 'Patio', capacity: 4, floorPlan: { x: 8, y: 70, width: 14, height: 16, shape: 'round' } },
  { tableNumber: 'T-09', label: 'Garden Patio 2', section: 'Patio', capacity: 4, floorPlan: { x: 28, y: 70, width: 14, height: 16, shape: 'round' } },
  { tableNumber: 'T-10', label: 'VIP Lounge', section: 'VIP Booth', capacity: 8, floorPlan: { x: 52, y: 68, width: 22, height: 20, shape: 'rect' } }
];

const computeExpectedCashPaisa = (session) =>
  Math.max(
    0,
    (session.openingCashPaisa || 0) +
      (session.cashSalesPaisa || 0) +
      (session.cashInPaisa || 0) -
      (session.cashOutPaisa || 0) -
      (session.refundsPaisa || 0)
  );

// @desc    Get currently open cashier session for logged-in staff
// @route   GET /api/pos/session/current
exports.getCurrentSession = async (req, res, next) => {
  try {
    const session = await CashierSession.findOne({
      ...scopeByTenant(req),
      cashier: req.user._id,
      status: 'open'
    }).sort({ openedAt: -1 });

    res.json({ success: true, session });
  } catch (error) {
    next(error);
  }
};

// @desc    List POS cashier sessions (for sales reconciliation)
// @route   GET /api/pos/sessions
exports.getSessions = async (req, res, next) => {
  try {
    const sessions = await CashierSession.find(scopeByTenant(req))
      .populate('cashier', 'name email role')
      .sort({ openedAt: -1 })
      .limit(30);
    res.json({ success: true, sessions });
  } catch (error) {
    next(error);
  }
};

// @desc    Open a cashier POS shift
// @route   POST /api/pos/session/open
exports.openSession = async (req, res, next) => {
  try {
    const { openingCash = 0, terminalName = 'Counter POS-1', branchId = null, notes = '' } = req.body;

    const existing = await CashierSession.findOne({
      ...scopeByTenant(req),
      cashier: req.user._id,
      status: 'open'
    });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'You already have an open POS shift. Close it before opening a new one.'
      });
    }

    const openingCashPaisa = Math.max(0, toPaisa(openingCash));
    const session = await CashierSession.create({
      tenantId: req.tenantId || null,
      branchId: branchId || req.user.branchId || null,
      cashier: req.user._id,
      cashierName: req.user.name,
      terminalName,
      status: 'open',
      openingCashPaisa,
      expectedCashPaisa: openingCashPaisa,
      notes
    });

    await recordAudit({
      req,
      action: 'POS_SESSION_OPENED',
      entityType: 'CashierSession',
      entityId: session._id,
      updatedValues: { openingCash: fromPaisa(openingCashPaisa), terminalName }
    });

    res.status(201).json({ success: true, session });
  } catch (error) {
    next(error);
  }
};

// @desc    Record cash pay-in or cash drop movement in active POS shift
// @route   POST /api/pos/session/cash-movement
exports.recordCashMovement = async (req, res, next) => {
  try {
    const { type, amount, reason = '' } = req.body;
    if (!['in', 'out'].includes(type)) {
      return res.status(400).json({ success: false, message: 'Movement type must be "in" or "out"' });
    }
    const amountPKR = Number(amount);
    if (!Number.isFinite(amountPKR) || amountPKR <= 0) {
      return res.status(400).json({ success: false, message: 'Valid positive amount is required' });
    }

    const session = await CashierSession.findOne({
      ...scopeByTenant(req),
      cashier: req.user._id,
      status: 'open'
    });
    if (!session) {
      return res.status(404).json({ success: false, message: 'No open POS shift found' });
    }

    const amountPaisa = toPaisa(amountPKR);
    session.cashMovements.push({
      type,
      amountPaisa,
      amountPKR: fromPaisa(amountPaisa),
      reason: String(reason || '').slice(0, 200),
      recordedBy: req.user._id
    });

    if (type === 'in') session.cashInPaisa += amountPaisa;
    else session.cashOutPaisa += amountPaisa;

    session.expectedCashPaisa = computeExpectedCashPaisa(session);
    await session.save();

    res.json({ success: true, session });
  } catch (error) {
    next(error);
  }
};

// @desc    Close active POS shift & compute cash reconciliation variance
// @route   POST /api/pos/session/close
exports.closeSession = async (req, res, next) => {
  try {
    const { actualCountedCash = 0, notes = '' } = req.body;
    const session = await CashierSession.findOne({
      ...scopeByTenant(req),
      cashier: req.user._id,
      status: 'open'
    });
    if (!session) {
      return res.status(404).json({ success: false, message: 'No open POS shift found to close' });
    }

    const actualPaisa = Math.max(0, toPaisa(actualCountedCash));
    const expectedPaisa = computeExpectedCashPaisa(session);

    session.expectedCashPaisa = expectedPaisa;
    session.actualCountedCashPaisa = actualPaisa;
    session.variancePaisa = actualPaisa - expectedPaisa;
    session.status = 'closed';
    session.closedAt = new Date();
    if (notes) session.notes = notes;
    await session.save();

    await recordAudit({
      req,
      action: 'POS_SESSION_CLOSED',
      entityType: 'CashierSession',
      entityId: session._id,
      updatedValues: {
        expectedCashPKR: fromPaisa(expectedPaisa),
        actualCountedCashPKR: fromPaisa(actualPaisa),
        variancePKR: fromPaisa(session.variancePaisa),
        ordersCount: session.ordersCount
      }
    });

    res.json({ success: true, session });
  } catch (error) {
    next(error);
  }
};

// @desc    Get dining tables (auto-seeds default floor layout once if empty)
// @route   GET /api/pos/tables
exports.getTables = async (req, res, next) => {
  try {
    const filter = scopeByTenant(req);
    let tables = await DiningTable.find(filter)
      .populate('currentOrderId', 'orderNumber totalPrice orderStatus')
      .sort({ tableNumber: 1 });

    if (tables.length === 0) {
      await DiningTable.insertMany(
        DEFAULT_TABLES.map((t) => ({
          ...t,
          qrToken: `ac-${t.tableNumber.toLowerCase().replace(/[^a-z0-9]/g, '')}-${crypto.randomBytes(4).toString('hex')}`,
          qrEnabled: true,
          tenantId: req.tenantId || null,
          branchId: req.user?.branchId || null
        }))
      );
      tables = await DiningTable.find(filter).sort({ tableNumber: 1 });
    } else {
      for (let i = 0; i < tables.length; i++) {
        if (!tables[i].qrToken) {
          const cleanNum = String(tables[i].tableNumber || `t${i + 1}`).toLowerCase().replace(/[^a-z0-9]/g, '');
          tables[i].qrToken = `ac-${cleanNum}-${crypto.randomBytes(4).toString('hex')}`;
          if (!tables[i].floorPlan || tables[i].floorPlan.x === undefined) {
            tables[i].floorPlan = DEFAULT_TABLES[i % DEFAULT_TABLES.length].floorPlan;
          }
          await tables[i].save();
        }
      }
    }

    res.json({ success: true, tables });
  } catch (error) {
    next(error);
  }
};

// @desc    Create or update dining table status
// @route   PATCH /api/pos/tables/:id
exports.updateTableStatus = async (req, res, next) => {
  try {
    const { status, capacity, label, section } = req.body;
    const table = await DiningTable.findOne({ _id: req.params.id, ...scopeByTenant(req) });
    if (!table) {
      return res.status(404).json({ success: false, message: 'Table not found' });
    }
    if (status) {
      table.status = status;
      if (status === 'available' || status === 'cleaning') {
        table.currentOrderId = null;
        table.activeOrderIds = [];
      }
    }
    if (capacity !== undefined) table.capacity = Math.max(1, Number(capacity) || 4);
    if (label !== undefined) table.label = label;
    if (section !== undefined) table.section = section;
    await table.save();
    res.json({ success: true, table });
  } catch (error) {
    next(error);
  }
};

// @desc    Create POS Counter / Dine-in / Takeaway order with atomic inventory & KDS sync
// @route   POST /api/pos/orders
exports.createPosOrder = async (req, res, next) => {
  try {
    const {
      orderItems = [],
      orderType = 'dine-in',
      tableId = null,
      tableNumber = '',
      customerName = 'Walk-in Guest',
      customerPhone = '03000000000',
      customerEmail = 'pos-guest@asiacafe.pk',
      paymentMethod = 'POS Cash',
      tenderedAmount = 0,
      discountAmount = 0,
      notes = ''
    } = req.body;

    if (!Array.isArray(orderItems) || orderItems.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one item is required for POS billing' });
    }
    if (!['dine-in', 'pickup'].includes(orderType)) {
      return res.status(400).json({ success: false, message: 'POS supports "dine-in" or "pickup" (takeaway)' });
    }

    // Require an open cashier shift for accurate cash/sales reconciliation
    const activeSession = await CashierSession.findOne({
      ...scopeByTenant(req),
      cashier: req.user._id,
      status: 'open'
    });
    if (!activeSession) {
      return res.status(400).json({
        success: false,
        message: 'Open a POS cashier shift before creating counter orders'
      });
    }

    let setting = await Setting.findOne(scopeByTenant(req));
    if (!setting) setting = await Setting.create({ tenantId: req.tenantId || null });

    let itemsPaisa = 0;
    const validatedOrderItems = [];

    for (const item of orderItems) {
      const dbProduct = await Product.findById(item.product).populate('category', 'slug');
      if (!dbProduct) {
        return res.status(404).json({ success: false, message: `Product ${item.product} not found` });
      }
      if (!dbProduct.isAvailable) {
        return res.status(400).json({ success: false, message: `"${dbProduct.name}" is unavailable` });
      }
      const quantity = Math.max(1, parseInt(item.quantity, 10) || 1);
      if (typeof dbProduct.stockQuantity === 'number' && dbProduct.stockQuantity < quantity) {
        return res.status(400).json({
          success: false,
          message: `Only ${dbProduct.stockQuantity} unit(s) of "${dbProduct.name}" remaining`
        });
      }

      const basePrice =
        dbProduct.discountPrice && dbProduct.discountPrice > 0 ? dbProduct.discountPrice : dbProduct.price;
      const basePaisa = toPaisa(basePrice);

      let sizeExtraPaisa = 0;
      let verifiedSizeName = 'Regular';
      const dbSizes = dbProduct.customizationOptions?.sizes || [];
      if (item.size && dbSizes.length > 0) {
        const matchedSize = dbSizes.find((s) => s.name.toLowerCase() === String(item.size).toLowerCase());
        if (matchedSize) {
          sizeExtraPaisa = toPaisa(matchedSize.extraPrice || 0);
          verifiedSizeName = matchedSize.name;
        }
      }

      let addOnsPaisa = 0;
      const verifiedAddOns = [];
      const dbAddOns = dbProduct.customizationOptions?.addOns || [];
      if (Array.isArray(item.addOns)) {
        for (const reqAddOn of item.addOns) {
          const matchedAddOn = dbAddOns.find(
            (a) => a.name.toLowerCase() === String(reqAddOn.name).toLowerCase()
          );
          if (matchedAddOn) {
            const p = toPaisa(matchedAddOn.price || 0);
            addOnsPaisa += p;
            verifiedAddOns.push({ name: matchedAddOn.name, price: fromPaisa(p) });
          }
        }
      }

      const unitPaisa = Math.max(0, sumPaisa(basePaisa, sizeExtraPaisa, addOnsPaisa));
      const itemTotalPaisa = unitPaisa * quantity;
      itemsPaisa += itemTotalPaisa;

      validatedOrderItems.push({
        product: dbProduct._id,
        sku: dbProduct.sku || '',
        name: dbProduct.name,
        image: dbProduct.image,
        basePriceSnapshot: basePrice,
        price: fromPaisa(unitPaisa),
        quantity,
        size: verifiedSizeName,
        spiceChoice: item.spiceChoice || dbProduct.spiceLevel || 'Mild',
        addOns: verifiedAddOns,
        specialInstructions: String(item.specialInstructions || '').slice(0, 300),
        kitchenStation: resolveKitchenStation(dbProduct.name, dbProduct.category?.slug),
        prepStatus: 'Pending',
        itemTotal: fromPaisa(itemTotalPaisa)
      });
    }

    const discountPaisa = Math.min(itemsPaisa, Math.max(0, toPaisa(discountAmount || 0)));
    const netItemsPaisa = Math.max(0, itemsPaisa - discountPaisa);
    const taxPaisa = calcPercentPaisa(netItemsPaisa, setting.taxRate ?? setting.taxPercentage ?? 0);
    const totalPaisa = sumPaisa(netItemsPaisa, taxPaisa);
    const totalPKR = fromPaisa(totalPaisa);

    const tenderedPaisa =
      paymentMethod === 'POS Cash' ? Math.max(totalPaisa, toPaisa(tenderedAmount || totalPKR)) : totalPaisa;
    const changeDuePaisa = paymentMethod === 'POS Cash' ? Math.max(0, tenderedPaisa - totalPaisa) : 0;

    let selectedTable = null;
    if (orderType === 'dine-in' && tableId) {
      selectedTable = await DiningTable.findById(tableId);
    }
    const finalTableNumber = selectedTable ? selectedTable.tableNumber : tableNumber || '';

    const orderNumber = `POS-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    const order = await Order.create({
      tenantId: req.tenantId || null,
      branchId: activeSession.branchId || req.user.branchId || null,
      user: req.user._id,
      orderNumber,
      orderType,
      fulfillmentType: orderType === 'dine-in' ? 'Dine-in' : 'Self Pickup',
      isPosOrder: true,
      posSessionId: activeSession._id,
      tableNumber: finalTableNumber,
      pickupTime: orderType === 'pickup' ? 'Counter Takeaway' : '',
      orderItems: validatedOrderItems,
      customerInfo: {
        name: String(customerName || 'Walk-in Guest').trim(),
        phone: String(customerPhone || '03000000000').trim(),
        email: String(customerEmail || 'pos-guest@asiacafe.pk').trim()
      },
      shippingAddress: {
        address: orderType === 'dine-in' ? `Dine-in Table ${finalTableNumber || 'Counter'}` : 'POS Takeaway Counter',
        city: setting.city || 'Lahore',
        deliveryInstructions: notes
      },
      paymentMethod,
      paymentStatus: 'Paid',
      isPaid: true,
      paidAt: new Date(),
      tenderedAmount: fromPaisa(tenderedPaisa),
      changeDue: fromPaisa(changeDuePaisa),
      currencyCode: setting.currencyCode || 'PKR',
      itemsPrice: fromPaisa(itemsPaisa),
      taxPrice: fromPaisa(taxPaisa),
      shippingPrice: 0,
      discountPrice: fromPaisa(discountPaisa),
      totalPrice: totalPKR,
      minorUnitSnapshot: {
        itemsPaisa,
        taxPaisa,
        shippingPaisa: 0,
        discountPaisa,
        loyaltyDiscountPaisa: 0,
        totalPaisa
      },
      orderStatus: 'Confirmed',
      statusTimeline: [
        {
          previousStatus: '',
          status: 'Confirmed',
          timestamp: new Date(),
          updatedBy: req.user._id,
          updatedByName: req.user.name,
          note: `POS counter order created by ${req.user.name} (${paymentMethod}).`
        }
      ],
      estimatedDeliveryTime: '15-20 mins'
    });

    const io = req.app.get('io');

    // Atomically deduct product stock & BOM inventory
    await deductInventoryForOrder(order, req.user._id, io);

    // Record real POS Payment transaction
    const posProviderMap = {
      'POS Cash': 'pos_cash',
      'POS Card Terminal': 'pos_card',
      'POS Mobile Wallet': 'pos_wallet',
      'POS Split': 'pos_split'
    };
    const posPayment = await Payment.create({
      tenantId: req.tenantId || null,
      order: order._id,
      user: req.user._id,
      provider: posProviderMap[paymentMethod] || 'pos_cash',
      transactionRef: `POSPAY-${orderNumber}`,
      merchantRef: orderNumber,
      amountPaisa: totalPaisa,
      currency: setting.currencyCode || 'PKR',
      status: 'Paid',
      verifiedAt: new Date()
    });
    order.paymentId = posPayment._id;
    await order.save();

    // Update Cashier Session tallies atomically
    if (paymentMethod === 'POS Cash') activeSession.cashSalesPaisa += totalPaisa;
    else if (paymentMethod === 'POS Card Terminal') activeSession.cardSalesPaisa += totalPaisa;
    else activeSession.walletSalesPaisa += totalPaisa;

    activeSession.ordersCount += 1;
    activeSession.expectedCashPaisa = computeExpectedCashPaisa(activeSession);
    await activeSession.save();

    if (selectedTable) {
      selectedTable.status = 'occupied';
      selectedTable.currentOrderId = order._id;
      await selectedTable.save();
    }

    if (io) {
      io.emit('new-order', order);
      io.emit('kitchen:new-order', order);
    }

    await recordAudit({
      req,
      action: 'POS_ORDER_CREATED',
      entityType: 'Order',
      entityId: order._id,
      updatedValues: { orderNumber, totalPrice: totalPKR, paymentMethod, tableNumber: finalTableNumber }
    });

    res.status(201).json({ success: true, order, session: activeSession });
  } catch (error) {
    next(error);
  }
};

// @desc    Fetch recent POS orders for receipt reprint & quick refund
// @route   GET /api/pos/orders/recent
exports.getRecentPosOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({
      ...scopeByTenant(req),
      isPosOrder: true
    })
      .sort({ createdAt: -1 })
      .limit(30);
    res.json({ success: true, orders });
  } catch (error) {
    next(error);
  }
};

// @desc    Process POS receipt refund & restore inventory cleanly
// @route   POST /api/pos/orders/:id/refund
exports.refundPosOrder = async (req, res, next) => {
  try {
    const { amount, reason = 'POS counter refund' } = req.body;
    const order = await Order.findOne({ _id: req.params.id, ...scopeByTenant(req) });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (order.paymentStatus === 'Refunded') {
      return res.status(400).json({ success: false, message: 'Order is already fully refunded' });
    }

    const totalPaisa = toPaisa(order.totalPrice);
    const refundPaisa = amount ? Math.min(totalPaisa, Math.max(1, toPaisa(amount))) : totalPaisa;
    const refundPKR = fromPaisa(refundPaisa);

    const refundDoc = await Refund.create({
      tenantId: order.tenantId || null,
      order: order._id,
      payment: order.paymentId || null,
      amountPaisa: refundPaisa,
      currency: order.currencyCode || 'PKR',
      reason,
      status: 'Processed',
      refundedBy: req.user._id
    });

    if (order.paymentId) {
      await Payment.findByIdAndUpdate(order.paymentId, {
        status: refundPaisa >= totalPaisa ? 'Refunded' : 'Partially Refunded'
      });
    }

    const isFull = refundPaisa >= totalPaisa;
    order.paymentStatus = isFull ? 'Refunded' : 'Partially Refunded';
    if (isFull) {
      order.orderStatus = 'Cancelled';
      order.statusTimeline.push({
        previousStatus: order.orderStatus,
        status: 'Cancelled',
        timestamp: new Date(),
        updatedBy: req.user._id,
        updatedByName: req.user.name,
        note: `POS Refund processed (${reason})`
      });
      await restoreInventoryForOrder(order, req.user._id, 'POS order refund');
    }
    await order.save();

    const activeSession = await CashierSession.findOne({
      ...scopeByTenant(req),
      cashier: req.user._id,
      status: 'open'
    });
    if (activeSession) {
      activeSession.refundsPaisa += refundPaisa;
      activeSession.expectedCashPaisa = computeExpectedCashPaisa(activeSession);
      await activeSession.save();
    }

    await recordAudit({
      req,
      action: 'POS_ORDER_REFUNDED',
      entityType: 'Order',
      entityId: order._id,
      updatedValues: { refundPKR, reason, fullRefund: isFull }
    });

    res.json({ success: true, refund: refundDoc, order, session: activeSession });
  } catch (error) {
    next(error);
  }
};
