const mongoose = require('mongoose');
const crypto = require('crypto');

const giftCardSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true
    },
    initialAmountPaisa: {
      type: Number,
      required: true,
      min: 100
    },
    balancePaisa: {
      type: Number,
      required: true,
      min: 0
    },
    currency: {
      type: String,
      default: 'PKR'
    },
    purchasedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    recipientName: {
      type: String,
      default: ''
    },
    recipientEmail: {
      type: String,
      default: '',
      lowercase: true,
      trim: true
    },
    message: {
      type: String,
      default: ''
    },
    isActive: {
      type: Boolean,
      default: true
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
    },
    redemptions: [
      {
        order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
        amountPaisa: { type: Number, required: true },
        redeemedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        redeemedAt: { type: Date, default: Date.now }
      }
    ]
  },
  { timestamps: true }
);

giftCardSchema.statics.generateUniqueCode = function () {
  return `GIFT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
};

module.exports = mongoose.model('GiftCard', giftCardSchema);
