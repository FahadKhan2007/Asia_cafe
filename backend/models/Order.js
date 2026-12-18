const mongoose = require('mongoose');

const { KITCHEN_STATIONS } = require('../utils/kitchenRouting');

const orderItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  sku: { type: String, default: '' },
  name: { type: String, required: true },
  image: { type: String, required: true },
  basePriceSnapshot: { type: Number, default: 0 },
  price: { type: Number, required: true },
  quantity: { type: Number, required: true, default: 1 },
  size: { type: String, default: 'Regular' },
  drinkChoice: { type: String, default: '' },
  spiceChoice: { type: String, default: '' },
  addOns: [
    {
      name: { type: String },
      price: { type: Number, default: 0 }
    }
  ],
  removedIngredients: [{ type: String }],
  specialInstructions: { type: String, default: '' },
  comboGroupId: { type: String, default: '' },
  comboLabel: { type: String, default: '' },
  kitchenStation: {
    type: String,
    enum: KITCHEN_STATIONS,
    default: 'General Preparation Station'
  },
  prepStatus: {
    type: String,
    enum: ['Pending', 'Preparing', 'Ready'],
    default: 'Pending'
  },
  prepStartedAt: { type: Date, default: null },
  prepCompletedAt: { type: Date, default: null },
  itemTotal: { type: Number, required: true }
});

const timelineItemSchema = new mongoose.Schema({
  previousStatus: { type: String, default: '' },
  status: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  updatedByName: { type: String, default: 'System' },
  note: { type: String, default: '' }
});

const crypto = require('crypto');

const ORDER_STATUSES = [
  // Clean Enterprise States
  'Placed',
  'Confirmed',
  'Preparing',
  'Ready',
  'Completed',
  'Cancelled',
  'Rejected',
  // Legacy / descriptive display statuses preserved for compatibility
  'Order Placed',
  'Order Confirmed',
  'Ready for Pickup',
  'Out for Delivery',
  'Arriving',
  'Delivered',
  'Picked Up',
  'Preparing Food',
  'Ready for Delivery'
];

const PAYMENT_STATUSES = ['Pending', 'Processing', 'Paid', 'Failed', 'Cancelled', 'Partially Refunded', 'Refunded'];
const DELIVERY_STATUSES = ['Unassigned', 'Assigned', 'Picked Up', 'Arriving', 'Delivered', 'Failed'];
const FULFILLMENT_TYPES = ['Home Delivery', 'Self Pickup', 'Dine-in'];

const orderSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    orderNumber: {
      type: String,
      unique: true,
      index: true
    },
    trackingToken: {
      type: String,
      unique: true,
      sparse: true,
      index: true
    },
    idempotencyKey: {
      type: String,
      unique: true,
      sparse: true
    },
    orderType: {
      type: String,
      enum: ['delivery', 'pickup', 'dine-in'],
      default: 'delivery',
      index: true
    },
    fulfillmentType: {
      type: String,
      enum: FULFILLMENT_TYPES,
      default: 'Home Delivery'
    },
    tableNumber: {
      type: String,
      default: ''
    },
    orderSource: {
      type: String,
      enum: ['web', 'pos', 'kiosk', 'qr', 'waiter'],
      default: 'web',
      index: true
    },
    kioskToken: {
      type: String,
      default: '',
      index: true
    },
    pickupTime: {
      type: String,
      default: ''
    },
    isScheduled: {
      type: Boolean,
      default: false
    },
    scheduledFor: {
      type: Date,
      default: null,
      index: true
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      default: null,
      index: true
    },
    deliveryZone: {
      type: String,
      default: ''
    },
    orderItems: [orderItemSchema],
    customerInfo: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, required: true }
    },
    shippingAddress: {
      address: { type: String, default: '' },
      city: { type: String, default: '' },
      area: { type: String, default: '' },
      landmark: { type: String, default: '' },
      postalCode: { type: String, default: '' },
      deliveryInstructions: { type: String, default: '' }
    },
    paymentMethod: {
      type: String,
      enum: [
        'Cash on Delivery',
        'Cash at Counter',
        'Online Payment',
        'POS Cash',
        'POS Card Terminal',
        'POS Mobile Wallet',
        'POS Split'
      ],
      default: 'Cash on Delivery'
    },
    isPosOrder: {
      type: Boolean,
      default: false
    },
    posSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CashierSession',
      default: null
    },
    tenderedAmount: {
      type: Number,
      default: 0
    },
    changeDue: {
      type: Number,
      default: 0
    },
    paymentProvider: {
      type: String,
      default: ''
    },
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null
    },
    paymentResult: {
      id: { type: String },
      status: { type: String },
      update_time: { type: String },
      email_address: { type: String }
    },
    currencyCode: {
      type: String,
      default: 'PKR'
    },
    itemsPrice: { type: Number, required: true, default: 0 },
    taxPrice: { type: Number, required: true, default: 0 },
    shippingPrice: { type: Number, required: true, default: 0 },
    discountPrice: { type: Number, default: 0 },
    loyaltyDiscount: { type: Number, default: 0 },
    loyaltyPointsRedeemed: { type: Number, default: 0 },
    loyaltyPointsEarned: { type: Number, default: 0 },
    giftCardCode: { type: String, default: '' },
    giftCardDiscount: { type: Number, default: 0 },
    couponCode: { type: String, default: '' },
    totalPrice: { type: Number, required: true, default: 0 },
    minorUnitSnapshot: {
      itemsPaisa: { type: Number, default: 0 },
      taxPaisa: { type: Number, default: 0 },
      shippingPaisa: { type: Number, default: 0 },
      discountPaisa: { type: Number, default: 0 },
      loyaltyDiscountPaisa: { type: Number, default: 0 },
      giftCardDiscountPaisa: { type: Number, default: 0 },
      totalPaisa: { type: Number, default: 0 }
    },
    orderStatus: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'Order Placed',
      index: true
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'Pending',
      index: true
    },
    deliveryStatus: {
      type: String,
      enum: DELIVERY_STATUSES,
      default: 'Unassigned',
      index: true
    },
    statusTimeline: [timelineItemSchema],
    assignedRider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      default: null
    },
    kitchenStaff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      default: null
    },
    priority: {
      type: String,
      enum: ['Normal', 'High', 'VIP'],
      default: 'Normal'
    },
    inventoryDeducted: {
      type: Boolean,
      default: false
    },
    inventoryRestored: {
      type: Boolean,
      default: false
    },
    cogsPaisa: {
      type: Number,
      default: 0
    },
    refundedPaisa: {
      type: Number,
      default: 0
    },
    loyaltyPointsReversed: {
      type: Boolean,
      default: false
    },
    cancellationReason: {
      type: String,
      default: ''
    },
    cancellationRequested: {
      type: Boolean,
      default: false
    },
    isPaid: { type: Boolean, default: false },
    paidAt: { type: Date },
    isDelivered: { type: Boolean, default: false },
    deliveredAt: { type: Date },
    estimatedDeliveryTime: { type: String, default: '30-40 mins' },
    prepDeadline: { type: Date }
  },
  {
    timestamps: true
  }
);

orderSchema.pre('save', function (next) {
  if (!this.orderNumber) {
    const randomSuffix = Math.floor(10000 + Math.random() * 90000);
    this.orderNumber = `AC-${randomSuffix}`;
  }
  if (!this.trackingToken) {
    this.trackingToken = crypto.randomBytes(12).toString('hex');
  }
  if (!this.fulfillmentType) {
    this.fulfillmentType =
      this.orderType === 'pickup'
        ? 'Self Pickup'
        : this.orderType === 'dine-in'
        ? 'Dine-in'
        : 'Home Delivery';
  }
  if (!this.prepDeadline) {
    this.prepDeadline = new Date(Date.now() + 20 * 60 * 1000);
  }
  if (!this.statusTimeline || this.statusTimeline.length === 0) {
    this.statusTimeline = [
      {
        previousStatus: '',
        status: this.orderStatus || 'Order Placed',
        timestamp: new Date(),
        updatedByName: 'System',
        note: 'Order successfully placed by customer.'
      }
    ];
  }
  next();
});

orderSchema.index({ tenantId: 1, createdAt: -1 });
orderSchema.statics.ORDER_STATUSES = ORDER_STATUSES;
orderSchema.statics.PAYMENT_STATUSES = PAYMENT_STATUSES;
orderSchema.statics.DELIVERY_STATUSES = DELIVERY_STATUSES;
orderSchema.statics.FULFILLMENT_TYPES = FULFILLMENT_TYPES;

module.exports = mongoose.model('Order', orderSchema);
