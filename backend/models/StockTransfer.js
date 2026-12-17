const mongoose = require('mongoose');

const stockTransferSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', default: null, index: true },
    fromBranch: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null }, // null = Central Warehouse
    toBranch: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },
    inventoryItem: { type: mongoose.Schema.Types.ObjectId, ref: 'Inventory', required: true },
    quantity: { type: Number, required: true, min: 0.01 },
    status: {
      type: String,
      enum: ['pending', 'in_transit', 'completed', 'cancelled'],
      default: 'pending',
      index: true
    },
    notes: { type: String, default: '' },
    initiatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    completedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    completedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model('StockTransfer', stockTransferSchema);
