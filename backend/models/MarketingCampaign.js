const mongoose = require('mongoose');

const marketingCampaignSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    type: {
      type: String,
      enum: ['promotional', 'winback', 'birthday', 'abandoned_cart', 'referral_promo'],
      default: 'promotional'
    },
    segment: {
      type: String,
      enum: ['all', 'VIP', 'Frequent', 'At-Risk', 'New'],
      default: 'all'
    },
    channel: {
      type: String,
      enum: ['in_app', 'email', 'sms', 'multi'],
      default: 'multi'
    },
    subject: {
      type: String,
      required: true
    },
    message: {
      type: String,
      required: true
    },
    promoCode: {
      type: String,
      default: ''
    },
    status: {
      type: String,
      enum: ['draft', 'sent', 'scheduled'],
      default: 'draft'
    },
    stats: {
      targetedCount: { type: Number, default: 0 },
      skippedOptOutCount: { type: Number, default: 0 },
      inAppCreated: { type: Number, default: 0 },
      emailsSent: { type: Number, default: 0 },
      smsDispatched: { type: Number, default: 0 },
      smsSimulated: { type: Number, default: 0 }
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    sentAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('MarketingCampaign', marketingCampaignSchema);
