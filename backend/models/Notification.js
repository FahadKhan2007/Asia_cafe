const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    roleTarget: {
      type: String,
      enum: ['customer', 'admin', 'kitchen_staff', 'delivery_staff', 'all'],
      default: 'customer',
      index: true
    },
    type: {
      type: String,
      enum: ['order', 'reservation', 'inventory', 'loyalty', 'promo', 'system'],
      default: 'order'
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    link: { type: String, default: '' },
    isRead: { type: Boolean, default: false, index: true }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Notification', notificationSchema);
