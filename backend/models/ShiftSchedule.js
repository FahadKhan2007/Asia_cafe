const mongoose = require('mongoose');

const shiftScheduleSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', default: null, index: true },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
    staff: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', required: true, index: true },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    shiftName: {
      type: String,
      enum: ['Morning', 'Evening', 'Night', 'Full Day'],
      default: 'Full Day'
    },
    startTime: { type: String, default: '10:00' },
    endTime: { type: String, default: '22:00' },
    station: { type: String, default: 'General' },
    notes: { type: String, default: '' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('ShiftSchedule', shiftScheduleSchema);
