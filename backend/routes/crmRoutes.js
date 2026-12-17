const express = require('express');
const router = express.Router();
const { protect, requirePermission } = require('../middleware/authMiddleware');
const {
  getCustomerSegments,
  getAbandonedCarts,
  remindAbandonedCart,
  getCampaigns,
  createCampaign,
  sendCampaign,
  updateCommunicationPreferences,
  unsubscribeEmail,
  createGiftCard,
  validateGiftCard,
  getMyGiftCards,
  getAllGiftCards,
  getMyReferral
} = require('../controllers/crmController');

router.get('/unsubscribe', unsubscribeEmail);
router.get('/gift-cards/validate/:code', validateGiftCard);

router.put('/preferences', protect, updateCommunicationPreferences);
router.get('/referral', protect, getMyReferral);
router.post('/gift-cards', protect, createGiftCard);
router.get('/gift-cards/my', protect, getMyGiftCards);

router.get('/gift-cards', protect, requirePermission('customers:read'), getAllGiftCards);
router.get('/segments', protect, requirePermission('customers:read'), getCustomerSegments);
router.get('/abandoned-carts', protect, requirePermission('customers:read'), getAbandonedCarts);
router.post('/abandoned-carts/:userId/remind', protect, requirePermission('customers:moderate'), remindAbandonedCart);
router.get('/campaigns', protect, requirePermission('customers:read'), getCampaigns);
router.post('/campaigns', protect, requirePermission('customers:moderate'), createCampaign);
router.post('/campaigns/:id/send', protect, requirePermission('customers:moderate'), sendCampaign);

module.exports = router;
