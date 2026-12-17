const mongoose = require('mongoose');

const checklistItemSchema = new mongoose.Schema({
  label: { type: String, required: true, trim: true },
  completed: { type: Boolean, default: false },
  completedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  completedByName: { type: String, default: '' },
  completedAt: { type: Date, default: null },
  note: { type: String, default: '' }
});

const operationalChecklistSchema = new mongoose.Schema(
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
    title: {
      type: String,
      required: true,
      trim: true
    },
    checklistType: {
      type: String,
      enum: ['Opening', 'Closing', 'Daily Sanitation', 'Food Safety'],
      default: 'Opening',
      index: true
    },
    station: {
      type: String,
      default: 'All Stations'
    },
    shiftDate: {
      type: String,
      default: () => new Date().toISOString().split('T')[0],
      index: true
    },
    items: [checklistItemSchema],
    completionPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    status: {
      type: String,
      enum: ['Pending', 'In Progress', 'Completed'],
      default: 'Pending',
      index: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: true }
);

operationalChecklistSchema.pre('save', function (next) {
  const total = this.items?.length || 0;
  if (total === 0) {
    this.completionPercent = 0;
    this.status = 'Pending';
  } else {
    const done = this.items.filter((i) => i.completed).length;
    this.completionPercent = Math.round((done / total) * 100);
    this.status = done === 0 ? 'Pending' : done === total ? 'Completed' : 'In Progress';
  }
  next();
});

module.exports = mongoose.model('OperationalChecklist', operationalChecklistSchema);
