const mongoose = require('mongoose');

const branchSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true
    },
    city: {
      type: String,
      required: true,
      default: 'Lahore'
    },
    address: {
      type: String,
      required: true
    },
    phone: {
      type: String,
      default: ''
    },
    manager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    franchiseOwnerName: {
      type: String,
      default: 'ASIA CAFE Central'
    },
    subscriptionPlan: {
      type: String,
      enum: ['Starter', 'Pro', 'Enterprise'],
      default: 'Enterprise'
    },
    openingHours: {
      type: String,
      default: '11:00 AM - 02:00 AM'
    },
    deliveryZones: [
      {
        name: String,
        fee: { type: Number, default: 150 },
        minOrder: { type: Number, default: 500 },
        estimatedTime: { type: String, default: '30 mins' }
      }
    ],
    unavailableProducts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    isActive: {
      type: Boolean,
      default: true,
      index: true
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Branch', branchSchema);
