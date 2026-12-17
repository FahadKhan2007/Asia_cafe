const mongoose = require('mongoose');

const supplierSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true
    },
    name: { type: String, required: true, trim: true },
    contactPerson: { type: String, default: '', trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, default: '', lowercase: true, trim: true },
    address: { type: String, default: '' },
    category: {
      type: String,
      enum: ['Proteins', 'Bakery', 'Dairy', 'Produce', 'Sauces & Spices', 'Beverages', 'Packaging', 'General'],
      default: 'General'
    },
    paymentTerms: { type: String, default: 'Net 15' },
    isActive: { type: Boolean, default: true, index: true }
  },
  {
    timestamps: true
  }
);

supplierSchema.index({ tenantId: 1, name: 1 });

module.exports = mongoose.model('Supplier', supplierSchema);
