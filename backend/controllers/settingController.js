const Setting = require('../models/Setting');
const { recordAudit } = require('../services/auditService');

// @desc    Get restaurant settings (includes active payment gateway readiness without leaking secrets)
// @route   GET /api/settings
// @access  Public
exports.getSettings = async (req, res, next) => {
  try {
    let setting = await Setting.findOne();
    if (!setting) {
      setting = await Setting.create({});
    }

    const gatewayReadiness = {
      safepay: Boolean(process.env.SAFEPAY_API_KEY && process.env.SAFEPAY_SECRET_KEY),
      payfast: Boolean(process.env.PAYFAST_MERCHANT_ID && process.env.PAYFAST_SECURED_KEY),
      jazzcash: Boolean(process.env.JAZZCASH_MERCHANT_ID && process.env.JAZZCASH_INTEGRITY_SALT),
      easypaisa: Boolean(process.env.EASYPAISA_STORE_ID && process.env.EASYPAISA_HASH_KEY)
    };

    const obj = setting.toObject();
    obj.onlinePaymentConfigured = Object.values(gatewayReadiness).some(Boolean);
    obj.gatewayReadiness = gatewayReadiness;

    res.json({
      success: true,
      settings: obj
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update restaurant settings (Admin only)
// @route   PUT /api/settings
// @access  Private/Admin
exports.updateSettings = async (req, res, next) => {
  try {
    let setting = await Setting.findOne();
    if (!setting) {
      setting = new Setting();
    }

    const updatableFields = [
      'restaurantName',
      'tagline',
      'phone',
      'email',
      'whatsapp',
      'address',
      'city',
      'currency',
      'currencyCode',
      'deliveryCharge',
      'minimumOrderAmount',
      'freeDeliveryThreshold',
      'taxPercentage',
      'isAcceptingOrders',
      'openingTime',
      'closingTime',
      'openingHours',
      'announcement',
      'enableOnlinePayment',
      'activePaymentProvider',
      'loyaltyEnabled',
      'loyaltyPointsPer100Rs',
      'loyaltyPointValueRs',
      'deliveryZones',
      'kioskSettings'
    ];

    const prevSnap = {
      activePaymentProvider: setting.activePaymentProvider,
      enableOnlinePayment: setting.enableOnlinePayment,
      taxPercentage: setting.taxPercentage,
      deliveryCharge: setting.deliveryCharge
    };

    updatableFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        setting[field] = req.body[field];
      }
    });

    await setting.save();

    await recordAudit({
      req,
      action: 'SETTINGS_UPDATED',
      entityType: 'Setting',
      entityId: setting._id,
      previousValues: prevSnap,
      updatedValues: {
        activePaymentProvider: setting.activePaymentProvider,
        enableOnlinePayment: setting.enableOnlinePayment,
        taxPercentage: setting.taxPercentage,
        deliveryCharge: setting.deliveryCharge
      }
    });

    res.json({
      success: true,
      message: 'Restaurant settings updated successfully',
      settings: setting
    });
  } catch (error) {
    next(error);
  }
};
