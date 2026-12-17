const express = require('express');
const router = express.Router();
const {
  validateCoupon,
  getPublicCoupons,
  getAllCouponsAdmin,
  createCoupon,
  updateCoupon,
  deleteCoupon
} = require('../controllers/couponController');
const { protect, adminOnly, optionalAuth } = require('../middleware/authMiddleware');

router.post('/validate', optionalAuth, validateCoupon);
router.get('/public', getPublicCoupons);

router.route('/')
  .get(protect, adminOnly, getAllCouponsAdmin)
  .post(protect, adminOnly, createCoupon);

router.route('/:id')
  .put(protect, adminOnly, updateCoupon)
  .delete(protect, adminOnly, deleteCoupon);

module.exports = router;
