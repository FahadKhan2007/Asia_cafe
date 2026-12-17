const mongoose = require('mongoose');

const operationalExpenseSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true
    },
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Rent', 'Utilities', 'Salaries', 'Marketing', 'Maintenance', 'Delivery Fuel', 'Packaging', 'Other'],
      default: 'Other',
      index: true
    },
    amountPaisa: { type: Number, required: true, min: 1 },
    incurredOn: { type: Date, default: Date.now, index: true },
    notes: { type: String, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('OperationalExpense', operationalExpenseSchema);
