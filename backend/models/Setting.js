const mongoose = require('mongoose');

const deliveryZoneSchema = new mongoose.Schema({
  name: { type: String, required: true },
  area: { type: String, required: true },
  postalCodes: [{ type: String }],
  fee: { type: Number, default: 150 },
  minOrder: { type: Number, default: 500 },
  estimatedTime: { type: String, default: '30-40 mins' },
  isActive: { type: Boolean, default: true }
});

const settingSchema = new mongoose.Schema(
  {
    restaurantName: { type: String, default: 'ASIA CAFE' },
    tagline: { type: String, default: 'Delicious Food, Delivered Fresh!' },
    phone: { type: String, default: '+92 (300) 234-5678' },
    email: { type: String, default: 'contact@asiacafe.pk' },
    whatsapp: { type: String, default: '+923002345678' },
    address: { type: String, default: '124 MM Alam Road, Gulberg III' },
    city: { type: String, default: 'Lahore' },
    currency: { type: String, default: 'Rs.' },
    currencyCode: { type: String, default: 'PKR' },
    deliveryCharge: { type: Number, default: 150 },
    minimumOrderAmount: { type: Number, default: 500 },
    freeDeliveryThreshold: { type: Number, default: 2500 },
    taxPercentage: { type: Number, default: 15 },
    isAcceptingOrders: { type: Boolean, default: true },
    openingTime: { type: String, default: '10:00 AM' },
    closingTime: { type: String, default: '12:00 AM' },
    openingHours: {
      monday: { type: String, default: '10:00 AM - 11:30 PM' },
      tuesday: { type: String, default: '10:00 AM - 11:30 PM' },
      wednesday: { type: String, default: '10:00 AM - 11:30 PM' },
      thursday: { type: String, default: '10:00 AM - 11:30 PM' },
      friday: { type: String, default: '10:00 AM - 12:30 AM' },
      saturday: { type: String, default: '10:00 AM - 12:30 AM' },
      sunday: { type: String, default: '11:00 AM - 11:30 PM' }
    },
    announcement: {
      type: String,
      default: '🔥 Welcome to ASIA CAFE! Use code WELCOME50 for 50% OFF your first order! Free delivery on orders over Rs. 2,500!'
    },
    enableOnlinePayment: { type: Boolean, default: true },
    activePaymentProvider: {
      type: String,
      enum: ['none', 'safepay', 'payfast', 'jazzcash', 'easypaisa'],
      default: 'none'
    },
    loyaltyEnabled: { type: Boolean, default: true },
    loyaltyPointsPer100Rs: { type: Number, default: 5 },
    loyaltyPointValueRs: { type: Number, default: 1 },
    loyaltyExpireDays: { type: Number, default: 180 },
    cancellationWindowMinutes: { type: Number, default: 10 },
    pickupEnabled: { type: Boolean, default: true },
    dineInEnabled: { type: Boolean, default: true },
    kioskSettings: {
      enabled: { type: Boolean, default: true },
      idleTimeoutSeconds: { type: Number, default: 90, min: 15, max: 600 },
      autoResetSeconds: { type: Number, default: 12, min: 5, max: 120 },
      allowDineIn: { type: Boolean, default: true },
      allowTakeaway: { type: Boolean, default: true },
      allowCashAtCounter: { type: Boolean, default: true },
      allowOnlinePayment: { type: Boolean, default: true },
      requireTableForDineIn: { type: Boolean, default: true },
      welcomeTitle: { type: String, default: 'Order Fresh at Touch Kiosk' },
      welcomeSubtitle: { type: String, default: 'Browse all 16 categories, customize your meal, and get an instant kitchen token!' }
    },
    holidays: [{ date: String, reason: String }],
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true
    },
    deliveryZones: {
      type: [deliveryZoneSchema],
      default: [
        {
          name: 'Gulberg & Liberty',
          area: 'Gulberg I, II, III',
          postalCodes: ['54660', '54600'],
          fee: 100,
          minOrder: 500,
          estimatedTime: '20-30 mins',
          isActive: true
        },
        {
          name: 'DHA Phases 1-6',
          area: 'Defence Housing Authority',
          postalCodes: ['54792', '54810'],
          fee: 180,
          minOrder: 800,
          estimatedTime: '30-45 mins',
          isActive: true
        },
        {
          name: 'Model Town & Garden Town',
          area: 'Model Town / Garden Town',
          postalCodes: ['54700', '54600'],
          fee: 150,
          minOrder: 600,
          estimatedTime: '25-35 mins',
          isActive: true
        },
        {
          name: 'Johar Town & Wapda Town',
          area: 'Johar Town',
          postalCodes: ['54782'],
          fee: 200,
          minOrder: 800,
          estimatedTime: '35-45 mins',
          isActive: true
        }
      ]
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Setting', settingSchema);
