const mongoose = require('mongoose');

const recipeVersionSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      default: null,
      index: true
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true
    },
    versionNumber: {
      type: Number,
      required: true,
      min: 1
    },
    ingredients: [{ type: String }],
    inventoryRecipe: [
      {
        inventoryItem: { type: mongoose.Schema.Types.ObjectId, ref: 'Inventory' },
        quantityRequired: { type: Number, default: 1 },
        unit: { type: String, default: 'pcs' },
        wastagePercent: { type: Number, default: 0 }
      }
    ],
    substitutions: [
      {
        originalIngredient: String,
        substituteIngredient: String,
        extraPricePaisa: { type: Number, default: 0 },
        note: String,
        isAvailable: { type: Boolean, default: true }
      }
    ],
    prepNotes: { type: String, default: '' },
    changeSummary: { type: String, default: 'Recipe revision saved' },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: true }
);

recipeVersionSchema.index({ product: 1, versionNumber: -1 });

module.exports = mongoose.model('RecipeVersion', recipeVersionSchema);
