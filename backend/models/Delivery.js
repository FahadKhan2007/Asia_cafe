const mongoose = require('mongoose');

const deliverySchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true,
      index: true
    },
    rider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      required: true,
      index: true
    },
    status: {
      type: String,
      enum: ['Assigned', 'Picked Up', 'In Transit', 'Arrived', 'Delivered', 'Failed'],
      default: 'Assigned',
      index: true
    },
    assignedAt: { type: Date, default: Date.now },
    pickedUpAt: Date,
    deliveredAt: Date,
    deliveryOtp: { type: String, default: '' },
    otpVerified: { type: Boolean, default: false },
    proofImageUrl: { type: String, default: '' },
    riderEarningPaisa: { type: Number, default: 10000 },
    currentLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      updatedAt: { type: Date, default: null }
    },
    locationHistory: [
      {
        lat: { type: Number },
        lng: { type: Number },
        recordedAt: { type: Date, default: Date.now }
      }
    ],
    deliveryNotes: { type: String, default: '' },
    proofNote: { type: String, default: '' }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Delivery', deliverySchema);
