const mongoose = require('mongoose');

const stockHistorySchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['restock', 'deduction', 'adjustment', 'initial'],
    required: true
  },
  change: { type: Number, required: true },
  previousQty: { type: Number, required: true },
  newQty: { type: Number, required: true },
  note: { type: String, default: '' },
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  timestamp: { type: Date, default: Date.now }
});

const inventorySchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true
    },
    name: { type: String, required: true, trim: true },
    sku: { type: String, unique: true, uppercase: true, trim: true },
    category: {
      type: String,
      enum: ['Proteins', 'Bakery', 'Dairy', 'Produce', 'Sauces & Spices', 'Beverages', 'Packaging'],
      default: 'Proteins'
    },
    unit: {
      type: String,
      enum: ['kg', 'g', 'ltr', 'ml', 'pcs', 'packs'],
      default: 'pcs'
    },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    minStock: { type: Number, required: true, min: 0, default: 10 },
    purchaseCost: { type: Number, min: 0, default: 0 },
    supplier: {
      name: { type: String, default: '' },
      phone: { type: String, default: '' },
      email: { type: String, default: '' }
    },
    batches: [
      {
        batchNumber: { type: String, required: true },
        quantity: { type: Number, required: true, min: 0 },
        expiryDate: { type: Date, required: true },
        costPerUnit: { type: Number, default: 0 },
        receivedAt: { type: Date, default: Date.now }
      }
    ],
    history: [stockHistorySchema]
  },
  {
    timestamps: true
  }
);

inventorySchema.pre('save', function (next) {
  if (!this.sku) {
    this.sku = 'INV-' + Math.random().toString(36).substring(2, 7).toUpperCase();
  }
  next();
});

module.exports = mongoose.model('Inventory', inventorySchema);
