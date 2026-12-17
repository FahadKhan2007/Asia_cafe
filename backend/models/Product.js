const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      index: true
    },
    sku: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
      sparse: true,
      index: true
    },
    description: {
      type: String,
      required: [true, 'Product description is required']
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price must be positive']
    },
    discountPrice: {
      type: Number,
      default: 0,
      min: [0, 'Discount price must be positive']
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
      index: true
    },
    image: {
      type: String,
      required: [true, 'Product image is required']
    },
    imagePublicId: {
      type: String,
      default: ''
    },
    gallery: [{ type: String }],
    ingredients: [{ type: String }],
    isAvailable: {
      type: Boolean,
      default: true,
      index: true
    },
    stockQuantity: {
      type: Number,
      default: 100,
      min: 0
    },
    isVeg: {
      type: Boolean,
      default: false,
      index: true
    },
    isNewArrival: {
      type: Boolean,
      default: false
    },
    isFeatured: {
      type: Boolean,
      default: false,
      index: true
    },
    isBestSeller: {
      type: Boolean,
      default: false,
      index: true
    },
    rating: {
      type: Number,
      default: 5.0,
      min: [0, 'Rating cannot be below 0'],
      max: [5, 'Rating cannot exceed 5']
    },
    numReviews: {
      type: Number,
      default: 0
    },
    preparationTime: {
      type: String,
      default: '15-20 mins'
    },
    calories: {
      type: Number,
      default: 0
    },
    nutrition: {
      calories: { type: Number, default: 0 },
      protein: { type: String, default: '24g' },
      carbs: { type: String, default: '38g' },
      fat: { type: String, default: '18g' }
    },
    spiceLevel: {
      type: String,
      enum: ['None', 'Mild', 'Medium', 'Hot', 'Extra Hot'],
      default: 'Mild',
      index: true
    },
    customizationOptions: {
      sizes: [
        {
          name: { type: String, required: true },
          extraPrice: { type: Number, default: 0 }
        }
      ],
      addOns: [
        {
          name: { type: String, required: true },
          price: { type: Number, required: true }
        }
      ],
      drinkOptions: [
        {
          name: { type: String, required: true },
          extraPrice: { type: Number, default: 0 }
        }
      ],
      removableIngredients: [{ type: String }]
    },
    inventoryRecipe: [
      {
        inventoryItem: { type: mongoose.Schema.Types.ObjectId, ref: 'Inventory' },
        quantityRequired: { type: Number, default: 1 },
        unit: { type: String, default: 'pcs' },
        wastagePercent: { type: Number, default: 0, min: 0, max: 50 }
      }
    ],
    substitutions: [
      {
        originalIngredient: { type: String, required: true, trim: true },
        substituteIngredient: { type: String, required: true, trim: true },
        extraPricePaisa: { type: Number, default: 0, min: 0 },
        note: { type: String, default: '' },
        isAvailable: { type: Boolean, default: true }
      }
    ],
    recipeVersion: {
      type: Number,
      default: 1,
      min: 1
    },
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true
    }
  },
  {
    timestamps: true
  }
);

productSchema.index({ tenantId: 1, category: 1, isAvailable: 1 });

productSchema.pre('save', function (next) {
  if (this.isModified('name') || !this.slug) {
    this.slug =
      this.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') +
      '-' +
      Date.now().toString().slice(-4);
  }
  if (!this.sku) {
    this.sku = 'AC-' + Math.random().toString(36).substring(2, 8).toUpperCase();
  }
  if ((!this.nutrition || !this.nutrition.calories) && this.calories) {
    this.nutrition = {
      ...(this.nutrition || {}),
      calories: this.calories
    };
  }
  next();
});

module.exports = mongoose.model('Product', productSchema);
