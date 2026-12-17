const mongoose = require('mongoose');

const shiftHandoverSchema = new mongoose.Schema(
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
    shiftLabel: {
      type: String,
      default: 'Day Shift'
    },
    shiftDate: {
      type: String,
      default: () => new Date().toISOString().split('T')[0],
      index: true
    },
    cashierSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CashierSession',
      default: null
    },
    metrics: {
      ordersCount: { type: Number, default: 0 },
      completedOrdersCount: { type: Number, default: 0 },
      pendingKitchenCount: { type: Number, default: 0 },
      grossSalesPaisa: { type: Number, default: 0 },
      cashSalesPaisa: { type: Number, default: 0 },
      cashVariancePaisa: { type: Number, default: 0 },
      wasteEventsCount: { type: Number, default: 0 },
      wasteCostPaisa: { type: Number, default: 0 },
      checklistsTotal: { type: Number, default: 0 },
      checklistsCompleted: { type: Number, default: 0 },
      overdueEquipmentCount: { type: Number, default: 0 }
    },
    handoverNotes: {
      type: String,
      default: ''
    },
    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    generatedByName: {
      type: String,
      default: ''
    },
    acknowledgedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    acknowledgedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

shiftHandoverSchema.index({ tenantId: 1, createdAt: -1 });

module.exports = mongoose.model('ShiftHandover', shiftHandoverSchema);
