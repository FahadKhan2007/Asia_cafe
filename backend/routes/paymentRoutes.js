const express = require('express');
const router = express.Router();
const {
  getPaymentConfig,
  initiatePayment,
  retryPayment,
  cancelPayment,
  verifyOrderPaymentStatus,
  handleWebhook,
  getAllPaymentsAdmin,
  getRefundsAdmin,
  refundPaymentAdmin
} = require('../controllers/paymentController');
const { protect, optionalAuth, requirePermission } = require('../middleware/authMiddleware');

router.get('/config', getPaymentConfig);
router.post('/initiate', optionalAuth, initiatePayment);
router.post('/:id/retry', optionalAuth, retryPayment);
router.post('/:id/cancel', optionalAuth, cancelPayment);
router.get('/order/:orderId/status', optionalAuth, verifyOrderPaymentStatus);
router.post('/webhook/:provider', handleWebhook);

router.get('/', protect, requirePermission('payments:read'), getAllPaymentsAdmin);
router.get('/refunds', protect, requirePermission('payments:read'), getRefundsAdmin);
router.post('/:id/refund', protect, requirePermission('payments:refund'), refundPaymentAdmin);

module.exports = router;
