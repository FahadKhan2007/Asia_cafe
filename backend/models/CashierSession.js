const mongoose = require('mongoose');

const cashMovementSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['in', 'out'],
    required: true
  },
  amountPaisa: {
    type: Number,
    required: true,
    min: 0
  },
  amountPKR: {
    type: Number,
    required: true,
    min: 0
  },
  reason: {
    type: String,
    default: ''
  },
  recordedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const cashierSessionSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      default: null,
      index: true
    },
    cashier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    cashierName: {
      type: String,
      default: 'Cashier'
    },
    terminalName: {
      type: String,
      default: 'Counter POS-1'
    },
    status: {
      type: String,
      enum: ['open', 'closed'],
      default: 'open',
      index: true
    },
    openedAt: {
      type: Date,
      default: Date.now
    },
    closedAt: {
      type: Date,
      default: null
    },
    openingCashPaisa: { type: Number, default: 0 },
    cashSalesPaisa: { type: Number, default: 0 },
    cardSalesPaisa: { type: Number, default: 0 },
    walletSalesPaisa: { type: Number, default: 0 },
    refundsPaisa: { type: Number, default: 0 },
    cashInPaisa: { type: Number, default: 0 },
    cashOutPaisa: { type: Number, default: 0 },
    expectedCashPaisa: { type: Number, default: 0 },
    actualCountedCashPaisa: { type: Number, default: 0 },
    variancePaisa: { type: Number, default: 0 },
    ordersCount: { type: Number, default: 0 },
    cashMovements: [cashMovementSchema],
    notes: {
      type: String,
      default: ''
    }
  },
  { timestamps: true }
);

cashierSessionSchema.index({ cashier: 1, status: 1 });
cashierSessionSchema.index({ createdAt: -1 });

module.exports = mongoose.model('CashierSession', cashierSessionSchema);
