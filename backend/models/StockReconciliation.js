const mongoose = require('mongoose');

const stockReconciliationSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', default: null, index: true },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
    inventoryItem: { type: mongoose.Schema.Types.ObjectId, ref: 'Inventory', required: true },
    systemQty: { type: Number, required: true },
    countedQty: { type: Number, required: true },
    varianceQty: { type: Number, required: true },
    varianceCostPaisa: { type: Number, default: 0 },
    reason: { type: String, default: 'Physical audit count' },
    reconciledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model('StockReconciliation', stockReconciliationSchema);
