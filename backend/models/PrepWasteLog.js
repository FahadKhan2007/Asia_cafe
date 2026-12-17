const mongoose = require('mongoose');

const prepWasteLogSchema = new mongoose.Schema(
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
    inventoryItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inventory',
      default: null
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null
    },
    itemName: {
      type: String,
      required: true,
      trim: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 0.01
    },
    unit: {
      type: String,
      default: 'pcs'
    },
    reason: {
      type: String,
      enum: ['Spoilage', 'Overcooked', 'Dropped', 'Expired', 'Prep Trim', 'Customer Return', 'Other'],
      default: 'Prep Trim'
    },
    station: {
      type: String,
      enum: ['Burger', 'Pizza', 'BBQ', 'Drinks', 'Prep Line', 'Bakery'],
      default: 'Prep Line'
    },
    estimatedCostPaisa: {
      type: Number,
      default: 0,
      min: 0
    },
    notes: {
      type: String,
      default: ''
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    recordedByName: {
      type: String,
      default: ''
    }
  },
  { timestamps: true }
);

prepWasteLogSchema.index({ tenantId: 1, createdAt: -1 });

module.exports = mongoose.model('PrepWasteLog', prepWasteLogSchema);
