const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    actorName: { type: String, default: 'System' },
    actorRole: { type: String, default: 'system' },
    action: {
      type: String,
      required: true,
      index: true
    },
    entityType: {
      type: String,
      required: true,
      index: true
    },
    entityId: {
      type: String,
      default: '',
      index: true
    },
    previousValues: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    updatedValues: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    ipAddress: { type: String, default: '' },
    userAgent: { type: String, default: '' }
  },
  {
    timestamps: true
  }
);

// Prevent updates or deletions on audit log records at schema hook level
auditLogSchema.pre(['updateOne', 'findOneAndUpdate', 'deleteOne', 'findOneAndDelete'], function () {
  throw new Error('AuditLog records are immutable and cannot be modified or deleted.');
});

auditLogSchema.index({ tenantId: 1, createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
