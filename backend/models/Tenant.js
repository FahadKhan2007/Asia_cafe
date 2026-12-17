const mongoose = require('mongoose');

const tenantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    tagline: { type: String, default: 'Delicious Food, Delivered Fresh!' },
    logo: { type: String, default: '' },
    domain: { type: String, default: '' },
    status: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
      index: true
    },
    branding: {
      primaryColor: { type: String, default: '#DC2626' },
      secondaryColor: { type: String, default: '#F59E0B' },
      darkColor: { type: String, default: '#0F172A' }
    },
    currency: { type: String, default: 'Rs.' },
    currencyCode: { type: String, default: 'PKR' },
    taxPercentage: { type: Number, default: 15 },
    minimumOrderAmount: { type: Number, default: 500 },
    freeDeliveryThreshold: { type: Number, default: 2500 },
    pickupEnabled: { type: Boolean, default: true },
    dineInEnabled: { type: Boolean, default: true },
    activePaymentProvider: {
      type: String,
      enum: ['none', 'safepay', 'payfast', 'jazzcash', 'easypaisa'],
      default: 'none'
    },
    holidays: [{ date: String, reason: String }],
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Tenant', tenantSchema);
