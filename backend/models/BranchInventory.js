const mongoose = require('mongoose');

const branchInventorySchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true
    },
    branch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: true,
      index: true
    },
    inventoryItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inventory',
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      default: 0,
      min: 0
    },
    minimumStock: {
      type: Number,
      default: 10
    },
    lastRestockedAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

branchInventorySchema.index({ branch: 1, inventoryItem: 1 }, { unique: true });

module.exports = mongoose.model('BranchInventory', branchInventorySchema);
