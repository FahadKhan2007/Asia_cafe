const express = require('express');
const router = express.Router();
const {
  getAllProducts,
  getProduct,
  getFeaturedProducts,
  getBestSellers,
  createProduct,
  updateProduct,
  deleteProduct
} = require('../controllers/productController');
const { protect, requirePermission } = require('../middleware/authMiddleware');

router.get('/featured', getFeaturedProducts);
router.get('/best-sellers', getBestSellers);

router.route('/')
  .get(getAllProducts)
  .post(protect, requirePermission('products:write'), createProduct);

router.route('/:identifier')
  .get(getProduct);

router.route('/:id')
  .put(protect, requirePermission('products:write'), updateProduct)
  .delete(protect, requirePermission('products:write'), deleteProduct);

module.exports = router;

