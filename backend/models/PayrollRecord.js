const mongoose = require('mongoose');

const payrollRecordSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', default: null, index: true },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
    staff: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', required: true, index: true },
    month: { type: String, required: true, index: true }, // YYYY-MM
    daysWorked: { type: Number, default: 0 },
    totalHoursWorked: { type: Number, default: 0 },
    baseSalaryPaisa: { type: Number, required: true, default: 0 },
    overtimePayPaisa: { type: Number, default: 0 },
    bonusesPaisa: { type: Number, default: 0 },
    deductionsPaisa: { type: Number, default: 0 },
    netPayPaisa: { type: Number, required: true, default: 0 },
    status: {
      type: String,
      enum: ['draft', 'paid'],
      default: 'draft',
      index: true
    },
    paidAt: { type: Date, default: null },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

payrollRecordSchema.index({ staff: 1, month: 1 }, { unique: true });

module.exports = mongoose.model('PayrollRecord', payrollRecordSchema);
