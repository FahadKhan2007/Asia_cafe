const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const addressSchema = new mongoose.Schema({
  label: { type: String, default: 'Home' },
  address: { type: String, required: true },
  city: { type: String, required: true },
  area: { type: String, default: '' },
  postalCode: { type: String, default: '' },
  phone: { type: String, default: '' },
  isDefault: { type: Boolean, default: false }
});

const savedCartItemSchema = new mongoose.Schema(
  {
    cartKey: String,
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    name: String,
    slug: String,
    image: String,
    price: Number,
    basePrice: Number,
    quantity: { type: Number, default: 1 },
    size: String,
    drinkChoice: { type: String, default: '' },
    spiceChoice: { type: String, default: '' },
    addOns: [{ name: String, price: Number }],
    removedIngredients: [String],
    specialInstructions: String,
    comboGroupId: { type: String, default: '' },
    comboLabel: { type: String, default: '' },
    itemTotal: Number
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide your name'],
      trim: true,
      maxlength: [60, 'Name cannot exceed 60 characters']
    },
    email: {
      type: String,
      required: [true, 'Please provide an email'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        'Please provide a valid email'
      ]
    },
    password: {
      type: String,
      required: [true, 'Please provide a password'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false
    },
    role: {
      type: String,
      enum: [
        'customer',
        'admin',
        'super_admin',
        'restaurant_admin',
        'manager',
        'waiter',
        'kitchen_staff',
        'delivery_staff'
      ],
      default: 'customer',
      index: true
    },
    phone: {
      type: String,
      default: ''
    },
    avatar: {
      type: String,
      default: ''
    },
    addresses: [addressSchema],
    wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    recentlyViewed: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    savedCart: [savedCartItemSchema],
    loyaltyPoints: {
      type: Number,
      default: 0,
      min: 0
    },
    isBlocked: {
      type: Boolean,
      default: false,
      index: true
    },
    deletionRequested: {
      type: Boolean,
      default: false
    },
    deletionRequestedAt: Date,
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true
    },
    permissions: [{ type: String }],
    tokenVersion: {
      type: Number,
      default: 0
    },
    passwordChangedAt: Date,
    twoFactorEnabled: {
      type: Boolean,
      default: false
    },
    twoFactorSecret: {
      type: String,
      select: false,
      default: ''
    },
    twoFactorTempSecret: {
      type: String,
      select: false,
      default: ''
    },
    twoFactorRecoveryCodes: {
      type: [
        {
          codeHash: String,
          used: { type: Boolean, default: false }
        }
      ],
      select: false,
      default: []
    },
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
    lastLoginIp: { type: String, default: '' },
    lastLoginAt: { type: Date, default: null },
    emailVerified: { type: Boolean, default: false },
    emailOtpHash: { type: String, select: false, default: '' },
    emailOtpExpire: Date,
    phoneVerified: { type: Boolean, default: false },
    phoneOtpHash: { type: String, select: false, default: '' },
    phoneOtpExpire: Date,
    activeSessions: [
      {
        sessionId: { type: String, required: true },
        userAgent: { type: String, default: '' },
        ipAddress: { type: String, default: '' },
        createdAt: { type: Date, default: Date.now },
        lastActiveAt: { type: Date, default: Date.now }
      }
    ],
    referralCode: { type: String, unique: true, sparse: true, uppercase: true, index: true },
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    birthDate: { type: String, default: '' },
    communicationPrefs: {
      emailPromos: { type: Boolean, default: true },
      smsPromos: { type: Boolean, default: true },
      orderUpdates: { type: Boolean, default: true }
    },
    lifetimeValuePaisa: { type: Number, default: 0 },
    lastOrderAt: { type: Date, default: null },
    branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null, index: true },
    refreshTokens: [
      {
        tokenHash: { type: String, required: true },
        sessionId: { type: String, default: '' },
        userAgent: { type: String, default: '' },
        ipAddress: { type: String, default: '' },
        expiresAt: { type: Date, required: true },
        createdAt: { type: Date, default: Date.now }
      }
    ],
    usedRefreshTokenHashes: {
      type: [String],
      select: false,
      default: []
    },
    securityAlerts: [
      {
        type: { type: String, required: true },
        message: { type: String, required: true },
        ipAddress: { type: String, default: '' },
        userAgent: { type: String, default: '' },
        resolved: { type: Boolean, default: false },
        createdAt: { type: Date, default: Date.now }
      }
    ],
    privacyPrefs: {
      analyticsConsent: { type: Boolean, default: true },
      marketingConsent: { type: Boolean, default: true },
      retentionDays: { type: Number, default: 365, min: 30, max: 3650 },
      dataExportRequestedAt: { type: Date, default: null }
    },
    resetPasswordToken: String,
    resetPasswordExpire: Date
  },
  {
    timestamps: true
  }
);

// Auto-generate referral code & encrypt password when created/modified
userSchema.pre('save', async function (next) {
  if (!this.referralCode) {
    this.referralCode = `AC${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
  }
  if (!this.isModified('password')) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  if (!this.isNew) {
    this.tokenVersion = (this.tokenVersion || 0) + 1;
    this.activeSessions = [];
    this.passwordChangedAt = new Date(Date.now() - 1000);
  }
  next();
});

// Compare password
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
