const mongoose = require('mongoose');

const staffSchema = new mongoose.Schema(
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
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true
    },
    baseSalaryPaisa: {
      type: Number,
      default: 4500000,
      min: 0
    },
    hireDate: {
      type: Date,
      default: Date.now
    },
    employeeCode: {
      type: String,
      unique: true,
      index: true
    },
    role: {
      type: String,
      enum: ['super_admin', 'restaurant_admin', 'manager', 'waiter', 'kitchen_staff', 'delivery_staff'],
      required: true
    },
    department: {
      type: String,
      enum: ['Management', 'Kitchen', 'Delivery', 'Front Desk'],
      default: 'Kitchen'
    },
    phone: { type: String, default: '' },
    vehicleType: { type: String, default: 'Bike' },
    vehicleNumber: { type: String, default: '' },
    shift: {
      type: String,
      enum: ['Morning', 'Evening', 'Night', 'Full Day'],
      default: 'Full Day'
    },
    status: {
      type: String,
      enum: ['active', 'on_leave', 'inactive'],
      default: 'active'
    },
    isAvailable: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

staffSchema.pre('save', function (next) {
  if (!this.employeeCode) {
    this.employeeCode = `STF-${Math.floor(1000 + Math.random() * 9000)}`;
  }
  next();
});

module.exports = mongoose.model('Staff', staffSchema);
