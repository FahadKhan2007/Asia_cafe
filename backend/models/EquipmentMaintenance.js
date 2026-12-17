const mongoose = require('mongoose');

const equipmentMaintenanceSchema = new mongoose.Schema(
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
    equipmentName: {
      type: String,
      required: true,
      trim: true
    },
    station: {
      type: String,
      default: 'Main Kitchen'
    },
    serialNumber: {
      type: String,
      default: ''
    },
    maintenanceType: {
      type: String,
      enum: ['Preventive', 'Calibration', 'Deep Clean', 'Repair'],
      default: 'Preventive'
    },
    intervalDays: {
      type: Number,
      default: 30,
      min: 1
    },
    lastServicedAt: {
      type: Date,
      default: Date.now
    },
    nextDueDate: {
      type: Date,
      required: true,
      index: true
    },
    estimatedCostPaisa: {
      type: Number,
      default: 0,
      min: 0
    },
    status: {
      type: String,
      enum: ['Scheduled', 'Overdue', 'Completed'],
      default: 'Scheduled',
      index: true
    },
    technicianName: {
      type: String,
      default: ''
    },
    notes: {
      type: String,
      default: ''
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('EquipmentMaintenance', equipmentMaintenanceSchema);
