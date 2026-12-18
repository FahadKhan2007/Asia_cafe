const Order = require('../models/Order');
const Product = require('../models/Product');
const Setting = require('../models/Setting');
const User = require('../models/User');
const LoyaltyTransaction = require('../models/LoyaltyTransaction');
const Delivery = require('../models/Delivery');
const GiftCard = require('../models/GiftCard');
const { evaluateCouponForOrder } = require('./couponController');
const { computeComboDiscountPercent } = require('./aiMealController');
const { deductInventoryForOrder, restoreInventoryForOrder } = require('../services/inventoryService');
const { notifyOrderPlaced, notifyOrderStatusChanged } = require('../services/notificationService');
const { recordAudit } = require('../services/auditService');
const { scopeByTenant } = require('../middleware/tenantMiddleware');
const { isStaffRole, isAdminRole } = require('../middleware/authMiddleware');
const { toPaisa, fromPaisa, calcPercentPaisa, sumPaisa } = require('../utils/money');
const { resolveKitchenStation } = require('../utils/kitchenRouting');

const TERMINAL_ORDER_STATUSES = ['Cancelled', 'Rejected', 'Delivered', 'Picked Up', 'Completed'];

const generateUniqueOrderNumber = async () => {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = `AC-${Math.floor(10000 + Math.random() * 90000)}`;
    const exists = await Order.exists({ orderNumber: candidate });
    if (!exists) return candidate;
  }
  return `AC-${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 90)}`;
};

// @desc    Create new order (strict backend price & customization validation in paisas)
// @route   POST /api/orders
// @access  Public (Guest or Logged In)
exports.createOrder = async (req, res, next) => {
  try {
    const {
      orderItems,
      customerInfo,
      orderType = 'delivery',
      pickupTime = '',
      tableNumber = '',
      deliveryZone = '',
      shippingAddress = {},
      paymentMethod = 'Cash on Delivery',
      paymentProvider = '',
      couponCode = '',
      redeemPoints = 0,
      giftCardCode = '',
      notes = '',
      isScheduled = false,
      scheduledFor = null,
      branchId = null
    } = req.body;

    const idempotencyKey = req.headers['idempotency-key'] || req.body.idempotencyKey || '';
    if (idempotencyKey) {
      const existingOrder = await Order.findOne({ idempotencyKey });
      if (existingOrder) {
        return res.status(200).json({ success: true, idempotentReplay: true, order: existingOrder });
      }
    }

    if (!orderItems || orderItems.length === 0) {
      return res.status(400).json({ success: false, message: 'No order items specified' });
    }

    if (orderType === 'delivery' && (!shippingAddress.address || !shippingAddress.city)) {
      return res.status(400).json({
        success: false,
        message: 'Delivery street address and city are required for delivery orders'
      });
    }

    let setting = await Setting.findOne(scopeByTenant(req));
    if (!setting) setting = await Setting.create({ tenantId: req.tenantId || null });

    const todayStr = new Date().toISOString().split('T')[0];
    const holidayMatch = (setting.holidays || []).find((h) => h.date === todayStr);
    if (!setting.isAcceptingOrders || holidayMatch) {
      return res.status(400).json({
        success: false,
        message: holidayMatch
          ? `ASIA CAFE is closed today (${holidayMatch.reason || 'Holiday'}).`
          : 'ASIA CAFE kitchen is temporarily closed for new online orders.'
      });
    }
    if (orderType === 'pickup' && setting.pickupEnabled === false) {
      return res.status(400).json({ success: false, message: 'Self pickup is currently disabled.' });
    }
    if (orderType === 'dine-in' && setting.dineInEnabled === false) {
      return res.status(400).json({ success: false, message: 'Dine-in ordering is currently disabled.' });
    }

    let itemsPaisa = 0;
    const validatedOrderItems = [];
    const categoryIds = [];

    for (const item of orderItems) {
      const dbProduct = await Product.findById(item.product).populate('category', 'slug');
      if (!dbProduct) {
        return res.status(404).json({
          success: false,
          message: `Product ${item.name || item.product} not found in catalog`
        });
      }
      if (!dbProduct.isAvailable) {
        return res.status(400).json({
          success: false,
          message: `"${dbProduct.name}" is currently out of stock`
        });
      }

      const quantity = Math.max(1, parseInt(item.quantity, 10) || 1);
      if (typeof dbProduct.stockQuantity === 'number' && dbProduct.stockQuantity < quantity) {
        return res.status(400).json({
          success: false,
          message: `Only ${dbProduct.stockQuantity} unit(s) of "${dbProduct.name}" available`
        });
      }

      if (dbProduct.category) categoryIds.push(dbProduct.category._id || dbProduct.category);

      const basePrice =
        dbProduct.discountPrice && dbProduct.discountPrice > 0
          ? dbProduct.discountPrice
          : dbProduct.price;
      const basePaisa = toPaisa(basePrice);

      // Strictly validate selected size against DB product options
      let sizeExtraPaisa = 0;
      let verifiedSizeName = 'Regular';
      const dbSizes = dbProduct.customizationOptions?.sizes || [];
      if (item.size && dbSizes.length > 0) {
        const matchedSize = dbSizes.find(
          (s) => s.name.toLowerCase() === String(item.size).toLowerCase()
        );
        if (matchedSize) {
          sizeExtraPaisa = toPaisa(matchedSize.extraPrice || 0);
          verifiedSizeName = matchedSize.name;
        }
      }

      // Strictly validate selected drink option against DB product options
      let drinkExtraPaisa = 0;
      let verifiedDrinkName = '';
      const dbDrinks = dbProduct.customizationOptions?.drinkOptions || [];
      if (item.drinkChoice && dbDrinks.length > 0) {
        const matchedDrink = dbDrinks.find(
          (d) => d.name.toLowerCase() === String(item.drinkChoice).toLowerCase()
        );
        if (matchedDrink) {
          drinkExtraPaisa = toPaisa(matchedDrink.extraPrice || 0);
          verifiedDrinkName = matchedDrink.name;
        }
      } else if (item.drinkChoice) {
        verifiedDrinkName = String(item.drinkChoice).slice(0, 60);
      }

      // Strictly validate selected add-ons against DB product addOns (NEVER trust client prices)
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
            verifiedAddOns.push({
              name: matchedAddOn.name,
              price: fromPaisa(p)
            });
          }
        }
      }

      const unitPaisa = Math.max(0, sumPaisa(basePaisa, sizeExtraPaisa, drinkExtraPaisa, addOnsPaisa));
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
        drinkChoice: verifiedDrinkName,
        spiceChoice: item.spiceChoice || dbProduct.spiceLevel || 'Mild',
        addOns: verifiedAddOns,
        removedIngredients: Array.isArray(item.removedIngredients)
          ? item.removedIngredients.slice(0, 15)
          : [],
        specialInstructions: String(item.specialInstructions || '').slice(0, 300),
        comboGroupId: String(item.comboGroupId || '').slice(0, 80),
        comboLabel: String(item.comboLabel || '').slice(0, 120),
        kitchenStation: resolveKitchenStation(dbProduct.name, dbProduct.category?.slug),
        prepStatus: 'Pending',
        itemTotal: fromPaisa(itemTotalPaisa)
      });
    }

    // Delivery Zone & Minimum Order Validation
    let zoneDeliveryFee = Number(setting.deliveryCharge || 150);
    let zoneMinOrder = Number(setting.minimumOrderAmount || 500);
    let estimatedTime = orderType === 'pickup' ? '15-20 mins' : '30-40 mins';

    if (orderType === 'delivery' && deliveryZone) {
      const matchedZone = (setting.deliveryZones || []).find(
        (z) =>
          z.isActive &&
          (z.name.toLowerCase() === deliveryZone.toLowerCase() ||
            z.area.toLowerCase() === deliveryZone.toLowerCase())
      );
      if (matchedZone) {
        zoneDeliveryFee = Number(matchedZone.fee || zoneDeliveryFee);
        zoneMinOrder = Number(matchedZone.minOrder || zoneMinOrder);
        estimatedTime = matchedZone.estimatedTime || estimatedTime;
      }
    }

    if (orderType === 'delivery' && itemsPaisa < toPaisa(zoneMinOrder)) {
      return res.status(400).json({
        success: false,
        message: `Minimum order for delivery is Rs. ${zoneMinOrder.toLocaleString()}`
      });
    }

    // Coupon Validation
    let discountPaisa = 0;
    let validatedCoupon = null;
    let couponFreeDelivery = false;

    // Server-verified Meal Builder Combo Discounts (grouped by comboGroupId)
    let comboDiscountPaisa = 0;
    const comboGroups = new Map();
    for (const vItem of validatedOrderItems) {
      if (!vItem.comboGroupId) continue;
      if (!comboGroups.has(vItem.comboGroupId)) comboGroups.set(vItem.comboGroupId, []);
      comboGroups.get(vItem.comboGroupId).push(vItem);
    }
    for (const groupItems of comboGroups.values()) {
      const distinctProducts = new Set(groupItems.map((i) => String(i.product)));
      const pct = computeComboDiscountPercent(distinctProducts.size);
      if (pct > 0) {
        const groupTotalPaisa = groupItems.reduce((sum, i) => sum + toPaisa(i.itemTotal || 0), 0);
        comboDiscountPaisa += calcPercentPaisa(groupTotalPaisa, pct);
      }
    }

    if (couponCode) {
      const couponEval = await evaluateCouponForOrder({
        code: couponCode,
        orderAmount: fromPaisa(itemsPaisa),
        categoryIds,
        user: req.user || null,
        email: customerInfo.email
      });

      if (couponEval.valid) {
        discountPaisa = couponEval.discountPaisa;
        validatedCoupon = couponEval.coupon;
        couponFreeDelivery = couponEval.grantsFreeDelivery;
      }
    }

    discountPaisa = Math.min(itemsPaisa, discountPaisa + comboDiscountPaisa);

    // Loyalty Points Redemption (for logged-in users)
    let loyaltyDiscountPaisa = 0;
    let pointsRedeemed = 0;
    if (req.user && redeemPoints > 0 && setting.loyaltyEnabled) {
      const freshUser = await User.findById(req.user._id);
      const maxUsablePoints = Math.min(Number(redeemPoints), freshUser?.loyaltyPoints || 0);
      if (maxUsablePoints > 0) {
        const pointValueRs = Number(setting.loyaltyPointValueRs || 1);
        const maxPossibleDiscountPaisa = Math.max(0, itemsPaisa - discountPaisa);
        const requestedDiscountPaisa = toPaisa(maxUsablePoints * pointValueRs);
        loyaltyDiscountPaisa = Math.min(requestedDiscountPaisa, maxPossibleDiscountPaisa);
        pointsRedeemed = Math.floor(fromPaisa(loyaltyDiscountPaisa) / pointValueRs);
        loyaltyDiscountPaisa = toPaisa(pointsRedeemed * pointValueRs);
      }
    }

    // Shipping / Delivery Charge calculation
    let shippingPaisa = 0;
    if (orderType === 'delivery') {
      shippingPaisa =
        couponFreeDelivery || itemsPaisa >= toPaisa(setting.freeDeliveryThreshold || 2500)
          ? 0
          : toPaisa(zoneDeliveryFee);
    }

    // Tax calculation
    const taxablePaisa = Math.max(0, itemsPaisa - discountPaisa - loyaltyDiscountPaisa);
    const taxPaisa = calcPercentPaisa(taxablePaisa, setting.taxPercentage || 0);
    let totalPaisa = sumPaisa(taxablePaisa, shippingPaisa, taxPaisa);

    // Digital Gift Card validation & deduction (integer paisas)
    let giftCardDiscountPaisa = 0;
    let appliedGiftCard = null;
    if (giftCardCode && String(giftCardCode).trim()) {
      const normalizedCard = String(giftCardCode).trim().toUpperCase();
      appliedGiftCard = await GiftCard.findOne({
        code: normalizedCard,
        isActive: true,
        expiresAt: { $gt: new Date() },
        balancePaisa: { $gt: 0 }
      });
      if (!appliedGiftCard) {
        return res.status(400).json({
          success: false,
          message: `Gift card "${normalizedCard}" is invalid, expired, or has zero balance.`
        });
      }
      giftCardDiscountPaisa = Math.min(appliedGiftCard.balancePaisa, totalPaisa);
      totalPaisa = Math.max(0, totalPaisa - giftCardDiscountPaisa);
    }

    const orderNumber = await generateUniqueOrderNumber();
    const fulfillmentType =
      orderType === 'pickup' ? 'Self Pickup' : orderType === 'dine-in' ? 'Dine-in' : 'Home Delivery';

    const order = await Order.create({
      tenantId: req.tenantId || null,
      branchId: branchId || req.user?.branchId || null,
      user: req.user ? req.user._id : null,
      orderNumber,
      idempotencyKey: idempotencyKey || undefined,
      orderType,
      fulfillmentType,
      isScheduled: Boolean(isScheduled && scheduledFor),
      scheduledFor: isScheduled && scheduledFor ? new Date(scheduledFor) : null,
      tableNumber: orderType === 'dine-in' ? tableNumber : '',
      pickupTime: orderType === 'pickup' ? pickupTime || 'ASAP (15-20 mins)' : '',
      deliveryZone: orderType === 'delivery' ? deliveryZone : '',
      orderItems: validatedOrderItems,
      customerInfo,
      shippingAddress: {
        address:
          shippingAddress.address ||
          (orderType === 'pickup'
            ? 'Self Pickup at Restaurant'
            : orderType === 'dine-in'
            ? `Dine-in Table ${tableNumber || 'Counter'}`
            : ''),
        city: shippingAddress.city || setting.city || 'Lahore',
        area: shippingAddress.area || deliveryZone || '',
        landmark: shippingAddress.landmark || '',
        postalCode: shippingAddress.postalCode || '',
        deliveryInstructions: shippingAddress.deliveryInstructions || notes || ''
      },
      paymentMethod,
      paymentStatus: 'Pending',
      deliveryStatus: 'Unassigned',
      paymentProvider: paymentMethod === 'Online Payment' ? paymentProvider || setting.activePaymentProvider : 'cod',
      currencyCode: setting.currencyCode || 'PKR',
      itemsPrice: fromPaisa(itemsPaisa),
      taxPrice: fromPaisa(taxPaisa),
      shippingPrice: fromPaisa(shippingPaisa),
      discountPrice: fromPaisa(discountPaisa),
      loyaltyDiscount: fromPaisa(loyaltyDiscountPaisa),
      loyaltyPointsRedeemed: pointsRedeemed,
      giftCardCode: appliedGiftCard ? appliedGiftCard.code : '',
      giftCardDiscount: fromPaisa(giftCardDiscountPaisa),
      couponCode: validatedCoupon ? validatedCoupon.code : '',
      totalPrice: fromPaisa(totalPaisa),
      minorUnitSnapshot: {
        itemsPaisa,
        taxPaisa,
        shippingPaisa,
        discountPaisa,
        loyaltyDiscountPaisa,
        giftCardDiscountPaisa,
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
          note:
            orderType === 'pickup'
              ? `Pickup order placed (${pickupTime || 'ASAP'}).`
              : 'Delivery order received by ASIA CAFE kitchen.'
        }
      ],
      // Online payments NEVER mark isPaid=true until gateway verification succeeds
      isPaid: false,
      paidAt: null,
      estimatedDeliveryTime: estimatedTime
    });

    // Update coupon usage stats atomically
    if (validatedCoupon) {
      validatedCoupon.usedCount += 1;
      const existingUse = validatedCoupon.usedBy.find(
        (u) =>
          (req.user && u.user && u.user.toString() === req.user._id.toString()) ||
          (u.email && u.email.toLowerCase() === customerInfo.email.toLowerCase())
      );
      if (existingUse) {
        existingUse.count += 1;
      } else {
        validatedCoupon.usedBy.push({
          user: req.user ? req.user._id : null,
          email: customerInfo.email.toLowerCase(),
          count: 1
        });
      }
      await validatedCoupon.save();
    }

    // Atomic Gift Card balance deduction
    if (appliedGiftCard && giftCardDiscountPaisa > 0) {
      appliedGiftCard.balancePaisa = Math.max(0, appliedGiftCard.balancePaisa - giftCardDiscountPaisa);
      appliedGiftCard.redemptions.push({
        order: order._id,
        amountPaisa: giftCardDiscountPaisa,
        redeemedBy: req.user ? req.user._id : null
      });
      await appliedGiftCard.save();
    }

    // Deduct redeemed loyalty points, update LTV & grant referral bonus on first order
    if (req.user) {
      const customer = await User.findById(req.user._id);
      if (customer) {
        if (pointsRedeemed > 0) {
          customer.loyaltyPoints = Math.max(0, customer.loyaltyPoints - pointsRedeemed);
          await LoyaltyTransaction.create({
            user: customer._id,
            order: order._id,
            type: 'redeem',
            points: -pointsRedeemed,
            balanceAfter: customer.loyaltyPoints,
            description: `Redeemed on Order #${order.orderNumber}`
          });
        }
        const wasFirstOrder = (customer.lifetimeValuePaisa || 0) === 0;
        customer.lifetimeValuePaisa = (customer.lifetimeValuePaisa || 0) + totalPaisa;
        customer.lastOrderAt = new Date();
        customer.savedCart = [];
        await customer.save();

        if (wasFirstOrder && customer.referredBy) {
          const referrer = await User.findById(customer.referredBy);
          if (referrer) {
            referrer.loyaltyPoints = (referrer.loyaltyPoints || 0) + 250;
            await referrer.save();
            await LoyaltyTransaction.create({
              tenantId: order.tenantId || null,
              user: referrer._id,
              order: order._id,
              type: 'earn',
              points: 250,
              balanceAfter: referrer.loyaltyPoints,
              description: `Referral reward for ${customer.name}'s first order`
            });
          }
        }
      }
    }

    const io = req.app.get('io');
    if (io) {
      io.to('admin').emit('order:new', order);
      io.to('kitchen_staff').emit('order:new', order);
    }

    await notifyOrderPlaced(order, io);

    res.status(201).json({
      success: true,
      order
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get logged in user orders
// @route   GET /api/orders/myorders
// @access  Private
exports.getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort('-createdAt');
    res.json({
      success: true,
      count: orders.length,
      orders
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get order by ID (Private: owner or authorized staff only)
// @route   GET /api/orders/:id
// @access  Private
exports.getOrderById = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('user', 'name email')
      .populate({ path: 'assignedRider', populate: { path: 'user', select: 'name phone' } });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const isOwner = order.user && order.user._id.toString() === req.user._id.toString();
    if (!isOwner && !isStaffRole(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this order'
      });
    }

    const delivery = await Delivery.findOne({ order: order._id }).select(
      'status currentLocation locationHistory deliveryOtp otpVerified proofImageUrl deliveredAt'
    );

    const payload = order.toObject();
    if (delivery) {
      payload.deliveryTracking = {
        status: delivery.status,
        currentLocation: delivery.currentLocation,
        locationHistory: delivery.locationHistory || [],
        proofImageUrl: delivery.proofImageUrl || '',
        otpVerified: delivery.otpVerified,
        deliveryOtp: isOwner || isAdminRole(req.user.role) ? delivery.deliveryOtp : undefined
      };
    }

    res.json({
      success: true,
      order: payload
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Public order tracking by Tracking Token or Order Number (masked summary only)
// @route   GET /api/orders/track/:orderNumber
// @access  Public
exports.trackOrder = async (req, res, next) => {
  try {
    const rawParam = req.params.orderNumber.trim();
    const tokenQuery = req.query.token ? String(req.query.token).trim() : '';
    const order = await Order.findOne({
      $or: [
        ...(tokenQuery ? [{ trackingToken: tokenQuery }] : []),
        { trackingToken: rawParam },
        { orderNumber: rawParam.toUpperCase() }
      ]
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: `Order #${req.params.orderNumber} not found. Please check your tracking ID.`
      });
    }

    const delivery = await Delivery.findOne({ order: order._id }).select(
      'status currentLocation locationHistory deliveryOtp otpVerified proofImageUrl'
    );
    const hasTrackingTokenMatch =
      (tokenQuery && tokenQuery === order.trackingToken) || rawParam === order.trackingToken;

    res.json({
      success: true,
      order: {
        _id: order._id,
        orderNumber: order.orderNumber,
        orderType: order.orderType,
        fulfillmentType: order.fulfillmentType,
        pickupTime: order.pickupTime,
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        deliveryStatus: order.deliveryStatus,
        statusTimeline: order.statusTimeline,
        orderItems: order.orderItems,
        itemsPrice: order.itemsPrice,
        taxPrice: order.taxPrice,
        shippingPrice: order.shippingPrice,
        discountPrice: order.discountPrice,
        loyaltyDiscount: order.loyaltyDiscount,
        totalPrice: order.totalPrice,
        paymentMethod: order.paymentMethod,
        isPaid: order.isPaid,
        estimatedDeliveryTime: order.estimatedDeliveryTime,
        createdAt: order.createdAt,
        deliveryTracking: delivery
          ? {
              status: delivery.status,
              currentLocation: delivery.currentLocation,
              locationHistory: delivery.locationHistory || [],
              otpVerified: delivery.otpVerified,
              proofImageUrl: delivery.proofImageUrl || '',
              deliveryOtp: hasTrackingTokenMatch ? delivery.deliveryOtp : undefined
            }
          : null,
        customerInfo: {
          name: order.customerInfo?.name
        },
        shippingAddress: {
          city: order.shippingAddress?.city,
          area: order.shippingAddress?.area
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Customer requests / performs order cancellation (enforces cancellation window & restores stock)
// @route   PUT /api/orders/:id/cancel
// @access  Private
exports.cancelOrderCustomer = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const isOwner = order.user && order.user.toString() === req.user._id.toString();
    if (!isOwner && !isAdminRole(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Not authorized to cancel this order' });
    }

    if (TERMINAL_ORDER_STATUSES.includes(order.orderStatus)) {
      return res.status(400).json({ success: false, message: `Order is already ${order.orderStatus}` });
    }

    const setting = await Setting.findOne(scopeByTenant(req));
    const windowMins = Number(setting?.cancellationWindowMinutes || 10);
    const elapsedMins = (Date.now() - new Date(order.createdAt).getTime()) / 60000;

    const cancellable = ['Order Placed', 'Placed', 'Order Confirmed', 'Confirmed'];
    const withinWindow = elapsedMins <= windowMins || order.orderStatus === 'Order Placed' || order.orderStatus === 'Placed';

    if ((!cancellable.includes(order.orderStatus) || !withinWindow) && !isAdminRole(req.user.role)) {
      order.cancellationRequested = true;
      order.cancellationReason = req.body.reason || 'Customer requested cancellation after prep window';
      await order.save();
      return res.json({
        success: true,
        message: 'Kitchen prep/cancellation window elapsed. Cancellation request escalated to branch manager.',
        order
      });
    }

    const prevStatus = order.orderStatus;
    const io = req.app.get('io');
    order.orderStatus = 'Cancelled';
    order.cancellationReason = req.body.reason || 'Cancelled by customer';
    if (!order.isPaid) order.paymentStatus = 'Cancelled';
    order.statusTimeline.push({
      previousStatus: prevStatus,
      status: 'Cancelled',
      timestamp: new Date(),
      updatedBy: req.user._id,
      updatedByName: req.user.name,
      note: order.cancellationReason
    });

    await restoreInventoryForOrder(order, req.user._id, order.cancellationReason, io);

    // Refund redeemed loyalty points if order cancelled
    if (order.user && order.loyaltyPointsRedeemed > 0 && !order.loyaltyPointsReversed) {
      const cust = await User.findById(order.user);
      if (cust) {
        cust.loyaltyPoints = (cust.loyaltyPoints || 0) + order.loyaltyPointsRedeemed;
        await cust.save();
        order.loyaltyPointsReversed = true;
        await LoyaltyTransaction.create({
          tenantId: order.tenantId || null,
          user: cust._id,
          order: order._id,
          type: 'adjust',
          points: order.loyaltyPointsRedeemed,
          balanceAfter: cust.loyaltyPoints,
          description: `Returned redeemed points for cancelled Order #${order.orderNumber}`
        });
      }
    }

    await order.save();
    await recordAudit({
      req,
      action: 'ORDER_CANCELLED',
      entityType: 'Order',
      entityId: order._id,
      previousValues: { orderStatus: prevStatus },
      updatedValues: { orderStatus: 'Cancelled', reason: order.cancellationReason }
    });

    if (io) {
      io.to(`order:${order.orderNumber}`).emit('order:updated', order);
      io.to('admin').emit('order:updated', order);
      io.to('kitchen_staff').emit('order:updated', order);
    }

    res.json({ success: true, message: 'Order cancelled and stock restored cleanly', order });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all orders (Admin & Kitchen)
// @route   GET /api/orders
// @access  Private/Staff
exports.getAllOrdersAdmin = async (req, res, next) => {
  try {
    const { status, search, paymentMethod, orderType, page = 1, limit = 25 } = req.query;
    const query = {};

    if (status && status !== 'all') {
      query.orderStatus = status;
    }
    if (paymentMethod && paymentMethod !== 'all') {
      query.paymentMethod = paymentMethod;
    }
    if (orderType && orderType !== 'all') {
      query.orderType = orderType;
    }

    if (search) {
      query.$or = [
        { orderNumber: { $regex: search.trim(), $options: 'i' } },
        { 'customerInfo.name': { $regex: search.trim(), $options: 'i' } },
        { 'customerInfo.phone': { $regex: search.trim(), $options: 'i' } }
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const totalCount = await Order.countDocuments(query);
    const totalPages = Math.ceil(totalCount / limitNum);

    const orders = await Order.find(query)
      .populate({ path: 'assignedRider', populate: { path: 'user', select: 'name phone' } })
      .sort('-createdAt')
      .skip(skip)
      .limit(limitNum);

    res.json({
      success: true,
      count: orders.length,
      totalCount,
      totalPages,
      currentPage: pageNum,
      orders
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update order status (Admin / Kitchen / Delivery Staff)
// @route   PUT /api/orders/:id/status
// @access  Private/Staff
exports.updateOrderStatusAdmin = async (req, res, next) => {
  try {
    const { status, note, priority, kitchenStaff } = req.body;
    const order = await Order.findOne(scopeByTenant(req, { _id: req.params.id }));

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const validStatuses = Order.ORDER_STATUSES;
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid order status. Must be one of: ${validStatuses.join(', ')}`
      });
    }

    const previousStatus = order.orderStatus;
    if (TERMINAL_ORDER_STATUSES.includes(previousStatus) && previousStatus !== status) {
      return res.status(400).json({
        success: false,
        message: `Invalid transition: order in terminal state "${previousStatus}" cannot move to "${status}"`
      });
    }

    order.orderStatus = status;
    if (priority && ['Normal', 'High', 'VIP'].includes(priority)) {
      order.priority = priority;
    }
    if (kitchenStaff) {
      order.kitchenStaff = kitchenStaff;
    }

    if ((status === 'Cancelled' || status === 'Rejected') && note) {
      order.cancellationReason = note;
    }

    // Keep separated deliveryStatus & paymentStatus synchronized
    if (status === 'Out for Delivery') order.deliveryStatus = 'Picked Up';
    if (status === 'Arriving') order.deliveryStatus = 'Arriving';
    if (status === 'Delivered') order.deliveryStatus = 'Delivered';

    order.statusTimeline.push({
      previousStatus,
      status,
      timestamp: new Date(),
      updatedBy: req.user._id,
      updatedByName: req.user.name,
      note: note || `Status updated from ${previousStatus} to ${status}`
    });

    const io = req.app.get('io');

    // Consistent atomic inventory deduction rule on confirmation/prep
    if (['Order Confirmed', 'Confirmed', 'Preparing', 'Preparing Food'].includes(status) && !order.inventoryDeducted) {
      try {
        await deductInventoryForOrder(order, req.user._id, io);
      } catch (invErr) {
        return res.status(400).json({ success: false, message: invErr.message });
      }
    }

    // Restore stock & reverse loyalty points if cancelled/rejected
    if (['Cancelled', 'Rejected'].includes(status)) {
      await restoreInventoryForOrder(order, req.user._id, note || status, io);
      if (!order.isPaid) order.paymentStatus = 'Cancelled';

      if (order.user && !order.loyaltyPointsReversed) {
        const cust = await User.findById(order.user);
        if (cust) {
          let netDelta = 0;
          if (order.loyaltyPointsRedeemed > 0) netDelta += order.loyaltyPointsRedeemed;
          if (order.loyaltyPointsEarned > 0) netDelta -= order.loyaltyPointsEarned;
          if (netDelta !== 0) {
            cust.loyaltyPoints = Math.max(0, (cust.loyaltyPoints || 0) + netDelta);
            await cust.save();
            order.loyaltyPointsReversed = true;
            await LoyaltyTransaction.create({
              tenantId: order.tenantId || null,
              user: cust._id,
              order: order._id,
              type: 'adjust',
              points: netDelta,
              balanceAfter: cust.loyaltyPoints,
              description: `Loyalty adjustment for ${status} Order #${order.orderNumber}`
            });
          }
        }
      }
    }

    if (['Delivered', 'Picked Up', 'Completed'].includes(status)) {
      order.isDelivered = true;
      order.deliveredAt = new Date();
      if (order.paymentMethod === 'Cash on Delivery' && !order.isPaid) {
        order.isPaid = true;
        order.paidAt = new Date();
        order.paymentStatus = 'Paid';
      }

      // Award loyalty points on completed order (once)
      if (order.user && !order.loyaltyPointsEarned) {
        const setting = await Setting.findOne(scopeByTenant(req));
        if (setting?.loyaltyEnabled) {
          const per100 = Number(setting.loyaltyPointsPer100Rs || 5);
          const earned = Math.floor((Number(order.totalPrice || 0) / 100) * per100);
          if (earned > 0) {
            const customer = await User.findById(order.user);
            if (customer) {
              customer.loyaltyPoints = (customer.loyaltyPoints || 0) + earned;
              await customer.save();
              order.loyaltyPointsEarned = earned;
              const expireDays = Number(setting.loyaltyExpireDays || 180);
              await LoyaltyTransaction.create({
                tenantId: order.tenantId || null,
                user: customer._id,
                order: order._id,
                type: 'earn',
                points: earned,
                balanceAfter: customer.loyaltyPoints,
                expiresAt: new Date(Date.now() + expireDays * 86400000),
                description: `Earned on completed Order #${order.orderNumber}`
              });
            }
          }
        }
      }
    }

    await order.save();

    await recordAudit({
      req,
      action: 'ORDER_STATUS_UPDATED',
      entityType: 'Order',
      entityId: order._id,
      previousValues: { orderStatus: previousStatus },
      updatedValues: { orderStatus: status, note }
    });

    if (io) {
      io.to(`order:${order.orderNumber}`).emit('order:updated', order);
      if (order.user) io.to(`user:${order.user.toString()}`).emit('order:updated', order);
      io.to('admin').emit('order:updated', order);
      io.to('kitchen_staff').emit('order:updated', order);
    }

    await notifyOrderStatusChanged(order, status, io);

    const delivery = await Delivery.findOne({ order: order._id }).select(
      'status currentLocation locationHistory deliveryOtp otpVerified proofImageUrl deliveredAt'
    );

    const payload = order.toObject();
    if (delivery) {
      payload.deliveryTracking = {
        status: delivery.status,
        currentLocation: delivery.currentLocation,
        locationHistory: delivery.locationHistory || [],
        proofImageUrl: delivery.proofImageUrl || '',
        otpVerified: delivery.otpVerified,
        deliveryOtp: isOwner || isAdminRole(req.user.role) ? delivery.deliveryOtp : undefined
      };
    }

    res.json({
      success: true,
      order: payload
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get dashboard & Recharts analytics statistics (Admin only)
// @route   GET /api/orders/stats/summary
// @access  Private/Admin
exports.getOrderStats = async (req, res, next) => {
  try {
    const { range = '30d', startDate, endDate } = req.query;

    const now = new Date();
    let fromDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    let toDate = new Date();

    if (range === 'today') {
      fromDate = new Date();
      fromDate.setHours(0, 0, 0, 0);
    } else if (range === '7d') {
      fromDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (range === '30d') {
      fromDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    } else if (range === '12m') {
      fromDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
    } else if (range === 'custom' && startDate) {
      fromDate = new Date(startDate);
      if (endDate) {
        toDate = new Date(endDate);
        toDate.setHours(23, 59, 59, 999);
      }
    }

    const dateMatch = { createdAt: { $gte: fromDate, $lte: toDate } };
    const nonCancelledMatch = { ...dateMatch, orderStatus: { $nin: ['Cancelled', 'Rejected'] } };

    const [
      totalOrders,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      totalCustomers,
      revenueResult,
      todayResult,
      statusCounts,
      revenueChart,
      bestSellers,
      recentOrders
    ] = await Promise.all([
      Order.countDocuments(dateMatch),
      Order.countDocuments({
        ...dateMatch,
        orderStatus: { $in: ['Order Placed', 'Order Confirmed', 'Preparing', 'Preparing Food', 'Ready for Pickup', 'Ready for Delivery', 'Out for Delivery', 'Arriving'] }
      }),
      Order.countDocuments({ ...dateMatch, orderStatus: { $in: ['Delivered', 'Picked Up'] } }),
      Order.countDocuments({ ...dateMatch, orderStatus: { $in: ['Cancelled', 'Rejected'] } }),
      User.countDocuments({ role: 'customer' }),
      Order.aggregate([
        { $match: nonCancelledMatch },
        { $group: { _id: null, total: { $sum: '$totalPrice' }, count: { $sum: 1 } } }
      ]),
      (() => {
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        return Order.aggregate([
          { $match: { createdAt: { $gte: startOfToday }, orderStatus: { $nin: ['Cancelled', 'Rejected'] } } },
          { $group: { _id: null, total: { $sum: '$totalPrice' }, count: { $sum: 1 } } }
        ]);
      })(),
      Order.aggregate([
        { $match: dateMatch },
        { $group: { _id: '$orderStatus', count: { $sum: 1 } } }
      ]),
      Order.aggregate([
        { $match: nonCancelledMatch },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            revenue: { $sum: '$totalPrice' },
            orders: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Order.aggregate([
        { $match: nonCancelledMatch },
        { $unwind: '$orderItems' },
        {
          $group: {
            _id: '$orderItems.name',
            quantity: { $sum: '$orderItems.quantity' },
            revenue: { $sum: '$orderItems.itemTotal' }
          }
        },
        { $sort: { quantity: -1 } },
        { $limit: 8 }
      ]),
      Order.find(dateMatch)
        .sort('-createdAt')
        .limit(8)
        .select('orderNumber customerInfo totalPrice orderStatus orderType paymentMethod isPaid createdAt')
    ]);

    const totalRevenue = revenueResult[0]?.total || 0;
    const activeOrdersCount = revenueResult[0]?.count || 0;
    const averageOrderValue = activeOrdersCount > 0 ? totalRevenue / activeOrdersCount : 0;

    res.json({
      success: true,
      stats: {
        totalOrders,
        pendingOrders,
        completedOrders,
        cancelledOrders,
        totalCustomers,
        totalRevenue: Math.round(totalRevenue),
        averageOrderValue: Math.round(averageOrderValue),
        todaySales: Math.round(todayResult[0]?.total || 0),
        todayOrdersCount: todayResult[0]?.count || 0,
        statusCounts,
        revenueChart: revenueChart.map((d) => ({
          date: d._id,
          revenue: Math.round(d.revenue),
          orders: d.orders
        })),
        bestSellers: bestSellers.map((b) => ({
          name: b._id,
          quantity: b.quantity,
          revenue: Math.round(b.revenue)
        })),
        recentOrders
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Export filtered orders CSV report (Admin only)
// @route   GET /api/orders/export/csv
// @access  Private/Admin
exports.exportOrdersCsv = async (req, res, next) => {
  try {
    const { status, startDate, endDate } = req.query;
    const query = {};
    if (status && status !== 'all') query.orderStatus = status;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.createdAt.$lte = end;
      }
    }

    const orders = await Order.find(query).sort('-createdAt').limit(2000);
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    const headers = [
      'Order Number',
      'Date',
      'Customer',
      'Phone',
      'Order Type',
      'Payment Method',
      'Paid',
      'Status',
      'Subtotal (PKR)',
      'Discount (PKR)',
      'Tax (PKR)',
      'Delivery (PKR)',
      'Total (PKR)'
    ];

    const rows = orders.map((o) =>
      [
        o.orderNumber,
        new Date(o.createdAt).toISOString(),
        o.customerInfo?.name,
        o.customerInfo?.phone,
        o.orderType,
        o.paymentMethod,
        o.isPaid ? 'Yes' : 'No',
        o.orderStatus,
        o.itemsPrice,
        o.discountPrice,
        o.taxPrice,
        o.shippingPrice,
        o.totalPrice
      ]
        .map(esc)
        .join(',')
    );

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="asia-cafe-orders.csv"');
    res.send([headers.join(','), ...rows].join('\n'));
  } catch (error) {
    next(error);
  }
};
