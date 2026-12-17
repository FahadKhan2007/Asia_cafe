const mongoose = require('mongoose');

const refundSchema = new mongoose.Schema(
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
    payment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
      index: true
    },
    amountPaisa: { type: Number, required: true, min: 1 },
    currency: { type: String, default: 'PKR' },
    reason: { type: String, required: true },
    status: {
      type: String,
      enum: ['Pending', 'Processed', 'Failed'],
      default: 'Processed',
      index: true
    },
    gatewayRefundRef: { type: String, default: '' },
    refundedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    refundedAt: { type: Date, default: Date.now }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Refund', refundSchema);
