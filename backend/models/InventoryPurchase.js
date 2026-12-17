const mongoose = require('mongoose');

const inventoryPurchaseSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true
    },
    inventoryItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inventory',
      required: true,
      index: true
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null
    },
    quantity: { type: Number, required: true, min: 0.01 },
    unitCostPaisa: { type: Number, required: true, min: 0 },
    totalCostPaisa: { type: Number, required: true, min: 0 },
    invoiceNumber: { type: String, default: '' },
    notes: { type: String, default: '' },
    receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    purchasedAt: { type: Date, default: Date.now }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('InventoryPurchase', inventoryPurchaseSchema);
