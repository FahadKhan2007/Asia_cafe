const mongoose = require('mongoose');

const PAYMENT_STATUSES = [
  'Pending',
  'Processing',
  'Paid',
  'Failed',
  'Cancelled',
  'Partially Refunded',
  'Refunded',
  // legacy lowercase aliases
  'initiated',
  'pending',
  'paid',
  'failed',
  'refunded',
  'partially_refunded'
];

const paymentSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    provider: {
      type: String,
      enum: ['cod', 'safepay', 'payfast', 'jazzcash', 'easypaisa', 'pos_cash', 'pos_card', 'pos_wallet', 'pos_split'],
      required: true
    },
    transactionRef: {
      type: String,
      unique: true,
      sparse: true,
      index: true
    },
    merchantRef: {
      type: String,
      required: true,
      index: true
    },
    idempotencyKey: {
      type: String,
      unique: true,
      sparse: true
    },
    amountPaisa: {
      type: Number,
      required: true,
      min: 0
    },
    currency: {
      type: String,
      default: 'PKR'
    },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'Pending',
      index: true
    },
    attempts: [
      {
        status: String,
        merchantRef: String,
        message: String,
        timestamp: { type: Date, default: Date.now }
      }
    ],
    refundedAmountPaisa: {
      type: Number,
      default: 0
    },
    refundReason: {
      type: String,
      default: ''
    },
    processedWebhookIds: [{ type: String }],
    gatewayResponse: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    paidAt: Date,
    refundedAt: Date
  },
  {
    timestamps: true
  }
);

paymentSchema.statics.PAYMENT_STATUSES = PAYMENT_STATUSES;

module.exports = mongoose.model('Payment', paymentSchema);
