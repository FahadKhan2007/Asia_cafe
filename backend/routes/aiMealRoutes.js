const express = require('express');
const router = express.Router();
const { optionalAuth } = require('../middleware/authMiddleware');
const {
  getRecommendations,
  getMealDealOptions,
  calculateMealDeal,
  placeMealDealOrder
} = require('../controllers/aiMealController');

router.get('/recommendations', optionalAuth, getRecommendations);
router.get('/meal-deals/options', getMealDealOptions);
router.post('/meal-deals/calculate', calculateMealDeal);
router.post('/meal-deals/order', optionalAuth, placeMealDealOrder);

module.exports = router;
