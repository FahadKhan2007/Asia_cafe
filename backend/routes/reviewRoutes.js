const express = require('express');
const router = express.Router();
const {
  createReview,
  getProductReviews,
  getAllReviewsAdmin,
  updateReviewStatusAdmin,
  deleteReviewAdmin
} = require('../controllers/reviewController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

router.get('/', protect, adminOnly, getAllReviewsAdmin);
router.put('/:id/status', protect, adminOnly, updateReviewStatusAdmin);
router.delete('/:id', protect, adminOnly, deleteReviewAdmin);

router.get('/product/:productId', getProductReviews);
router.post('/product/:productId', protect, createReview);

module.exports = router;
