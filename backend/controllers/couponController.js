const Coupon = require('../models/Coupon');
const { toPaisa, fromPaisa, calcPercentPaisa } = require('../utils/money');

/**
 * Shared coupon evaluation helper returning paisa discount + validation result
 */
const evaluateCouponForOrder = async ({ code, orderAmount, categoryIds = [], user = null, email = '' }) => {
  const coupon = await Coupon.findOne({
    code: code.trim().toUpperCase()
  });

  if (!coupon) {
    return { valid: false, status: 404, message: 'Invalid coupon code' };
  }
  if (!coupon.isActive) {
    return { valid: false, status: 400, message: 'This coupon code is no longer active' };
  }
  if (coupon.startDate && new Date() < new Date(coupon.startDate)) {
    return { valid: false, status: 400, message: 'This coupon promotion has not started yet' };
  }
  if (new Date() > new Date(coupon.expiryDate)) {
    return { valid: false, status: 400, message: 'This coupon has expired' };
  }
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, status: 400, message: 'This coupon has reached its maximum redemption limit' };
  }

  // Per-customer usage limit check
  if (coupon.perCustomerLimit > 0 && (user || email)) {
    const match = (coupon.usedBy || []).find(
      (entry) =>
        (user && entry.user && entry.user.toString() === user._id.toString()) ||
        (email && entry.email && entry.email.toLowerCase() === email.toLowerCase())
    );
    if (match && match.count >= coupon.perCustomerLimit) {
      return {
        valid: false,
        status: 400,
        message: `You have already redeemed this coupon the maximum (${coupon.perCustomerLimit}) time(s)`
      };
    }
  }

  // Category-specific eligibility check
  if (Array.isArray(coupon.applicableCategories) && coupon.applicableCategories.length > 0 && categoryIds.length > 0) {
    const allowedSet = new Set(coupon.applicableCategories.map((c) => c.toString()));
    const hasMatch = categoryIds.some((cid) => allowedSet.has(cid.toString()));
    if (!hasMatch) {
      return {
        valid: false,
        status: 400,
        message: 'This coupon does not apply to the categories currently in your cart'
      };
    }
  }

  const orderPaisa = toPaisa(orderAmount);
  const minPaisa = toPaisa(coupon.minOrderAmount || 0);
  if (orderPaisa < minPaisa) {
    return {
      valid: false,
      status: 400,
      message: `This coupon requires a minimum order of Rs. ${Number(coupon.minOrderAmount).toLocaleString()}`
    };
  }

  let discountPaisa = 0;
  let grantsFreeDelivery = false;

  if (coupon.discountType === 'free_delivery') {
    grantsFreeDelivery = true;
    discountPaisa = 0;
  } else if (coupon.discountType === 'percentage') {
    discountPaisa = calcPercentPaisa(orderPaisa, coupon.discountAmount);
    if (coupon.maxDiscountAmount > 0) {
      const capPaisa = toPaisa(coupon.maxDiscountAmount);
      if (discountPaisa > capPaisa) discountPaisa = capPaisa;
    }
  } else {
    discountPaisa = toPaisa(coupon.discountAmount);
  }

  discountPaisa = Math.min(discountPaisa, orderPaisa);

  return {
    valid: true,
    coupon,
    discountPaisa,
    calculatedDiscount: fromPaisa(discountPaisa),
    grantsFreeDelivery
  };
};

// @desc    Validate a coupon code
// @route   POST /api/coupons/validate
// @access  Public (Optional Auth for per-customer limit check)
exports.validateCoupon = async (req, res, next) => {
  try {
    const { code, orderAmount, categoryIds = [], email = '' } = req.body;
    if (!code) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a coupon code'
      });
    }

    const result = await evaluateCouponForOrder({
      code,
      orderAmount: Number(orderAmount) || 0,
      categoryIds,
      user: req.user || null,
      email
    });

    if (!result.valid) {
      return res.status(result.status || 400).json({
        success: false,
        message: result.message
      });
    }

    const { coupon } = result;

    res.json({
      success: true,
      valid: true,
      coupon: {
        code: coupon.code,
        discountType: coupon.discountType,
        discountAmount: coupon.discountAmount,
        minOrderAmount: coupon.minOrderAmount || 0,
        maxDiscountAmount: coupon.maxDiscountAmount || 0,
        grantsFreeDelivery: result.grantsFreeDelivery,
        calculatedDiscount: result.calculatedDiscount,
        description: coupon.description
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all active public coupons (for Offers page)
// @route   GET /api/coupons/public
// @access  Public
exports.getPublicCoupons = async (req, res, next) => {
  try {
    const coupons = await Coupon.find({
      isActive: true,
      expiryDate: { $gte: new Date() }
    })
      .populate('applicableCategories', 'name slug')
      .sort('-discountAmount');

    res.json({
      success: true,
      count: coupons.length,
      coupons
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all coupons (Admin only)
// @route   GET /api/coupons
// @access  Private/Admin
exports.getAllCouponsAdmin = async (req, res, next) => {
  try {
    const coupons = await Coupon.find()
      .populate('applicableCategories', 'name slug')
      .sort('-createdAt');
    res.json({
      success: true,
      count: coupons.length,
      coupons
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new coupon
// @route   POST /api/coupons
// @access  Private/Admin
exports.createCoupon = async (req, res, next) => {
  try {
    const {
      code,
      discountType,
      discountAmount,
      minOrderAmount,
      maxDiscountAmount,
      usageLimit,
      perCustomerLimit,
      applicableCategories,
      expiryDate,
      description,
      isActive
    } = req.body;

    const exists = await Coupon.findOne({ code: code.trim().toUpperCase() });
    if (exists) {
      return res.status(400).json({
        success: false,
        message: 'A coupon with this code already exists'
      });
    }

    const coupon = await Coupon.create({
      code: code.trim().toUpperCase(),
      discountType: discountType || 'percentage',
      discountAmount: Number(discountAmount) || 0,
      minOrderAmount: Number(minOrderAmount) || 0,
      maxDiscountAmount: Number(maxDiscountAmount) || 0,
      usageLimit: Number(usageLimit) || 0,
      perCustomerLimit: Number(perCustomerLimit) || 0,
      applicableCategories: Array.isArray(applicableCategories) ? applicableCategories : [],
      expiryDate: expiryDate ? new Date(expiryDate) : undefined,
      description: description || '',
      isActive: isActive !== undefined ? isActive : true
    });

    res.status(201).json({
      success: true,
      coupon
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update coupon
// @route   PUT /api/coupons/:id
// @access  Private/Admin
exports.updateCoupon = async (req, res, next) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: 'Coupon not found'
      });
    }

    const fields = [
      'code',
      'discountType',
      'discountAmount',
      'minOrderAmount',
      'maxDiscountAmount',
      'usageLimit',
      'perCustomerLimit',
      'applicableCategories',
      'expiryDate',
      'description',
      'isActive'
    ];

    fields.forEach((f) => {
      if (req.body[f] !== undefined) {
        if (f === 'code') coupon.code = req.body.code.trim().toUpperCase();
        else coupon[f] = req.body[f];
      }
    });

    await coupon.save();

    res.json({
      success: true,
      coupon
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete coupon
// @route   DELETE /api/coupons/:id
// @access  Private/Admin
exports.deleteCoupon = async (req, res, next) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: 'Coupon not found'
      });
    }

    await coupon.deleteOne();

    res.json({
      success: true,
      message: 'Coupon deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

exports.evaluateCouponForOrder = evaluateCouponForOrder;
