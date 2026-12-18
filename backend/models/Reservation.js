const mongoose = require('mongoose');

const reservationSchema = new mongoose.Schema(
  {
    reservationNumber: {
      type: String,
      unique: true,
      index: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    customerName: { type: String, required: true, trim: true },
    customerEmail: { type: String, required: true, lowercase: true, trim: true },
    customerPhone: { type: String, required: true, trim: true },
    date: { type: String, required: true, index: true },
    time: { type: String, required: true },
    guests: { type: Number, required: true, min: 1, max: 30 },
    tableArea: {
      type: String,
      enum: ['Indoor Lounge', 'Family Hall', 'Outdoor Patio', 'VIP Booth'],
      default: 'Indoor Lounge'
    },
    specialRequests: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Seated', 'Completed', 'Cancelled', 'Rejected', 'No-Show'],
      default: 'Pending',
      index: true
    },
    tableAssigned: { type: String, default: '' },
    rejectionReason: { type: String, default: '' },
    cancellationReason: { type: String, default: '' }
  },
  {
    timestamps: true
  }
);

reservationSchema.pre('save', async function (next) {
  if (!this.reservationNumber) {
    let candidate = '';
    for (let i = 0; i < 6; i += 1) {
      candidate = `RSV-${Math.floor(10000 + Math.random() * 90000)}`;
      const exists = await this.constructor.exists({ reservationNumber: candidate });
      if (!exists) break;
    }
    this.reservationNumber = candidate || `RSV-${Date.now().toString().slice(-6)}`;
  }
  next();
});

module.exports = mongoose.model('Reservation', reservationSchema);
