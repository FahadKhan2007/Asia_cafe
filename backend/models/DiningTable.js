const mongoose = require('mongoose');
const crypto = require('crypto');

const diningTableSchema = new mongoose.Schema(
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
    tableNumber: {
      type: String,
      required: true,
      trim: true
    },
    label: {
      type: String,
      default: ''
    },
    section: {
      type: String,
      enum: ['Main Hall', 'Family Lounge', 'Patio', 'VIP Booth'],
      default: 'Main Hall'
    },
    capacity: {
      type: Number,
      default: 4,
      min: 1
    },
    status: {
      type: String,
      enum: ['available', 'occupied', 'reserved', 'cleaning'],
      default: 'available',
      index: true
    },
    currentOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null
    },
    activeOrderIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Order'
      }
    ],
    assignedWaiter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    floorPlan: {
      x: { type: Number, default: 10, min: 0, max: 100 },
      y: { type: Number, default: 10, min: 0, max: 100 },
      width: { type: Number, default: 14, min: 6, max: 40 },
      height: { type: Number, default: 16, min: 6, max: 40 },
      shape: { type: String, enum: ['square', 'round', 'rect'], default: 'square' }
    },
    qrToken: {
      type: String,
      unique: true,
      sparse: true,
      index: true
    },
    qrEnabled: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

diningTableSchema.pre('save', function (next) {
  if (!this.qrToken) {
    const cleanNum = String(this.tableNumber || 'tbl').toLowerCase().replace(/[^a-z0-9]/g, '');
    this.qrToken = `ac-${cleanNum}-${crypto.randomBytes(4).toString('hex')}`;
  }
  next();
});

diningTableSchema.index({ tenantId: 1, branchId: 1, tableNumber: 1 }, { unique: true });

module.exports = mongoose.model('DiningTable', diningTableSchema);
