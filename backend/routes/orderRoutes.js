const express = require('express');
const router = express.Router();
const {
  createOrder,
  getMyOrders,
  getOrderById,
  trackOrder,
  cancelOrderCustomer,
  getAllOrdersAdmin,
  updateOrderStatusAdmin,
  getOrderStats,
  exportOrdersCsv
} = require('../controllers/orderController');
const { protect, adminOnly, kitchenOnly, optionalAuth, isStaffRole } = require('../middleware/authMiddleware');
const { validate, createOrderSchema } = require('../validators/schemas');

const staffOnly = (req, res, next) => {
  if (req.user && isStaffRole(req.user.role)) return next();
  return res.status(403).json({ success: false, message: 'Staff access required' });
};

// Admin analytics & CSV exports
router.get('/stats/summary', protect, adminOnly, getOrderStats);
router.get('/export/csv', protect, adminOnly, exportOrdersCsv);

// Customer specific
router.get('/myorders', protect, getMyOrders);
router.get('/track/:orderNumber', trackOrder);
router.put('/:id/cancel', protect, cancelOrderCustomer);

router
  .route('/')
  .post(optionalAuth, validate(createOrderSchema), createOrder)
  .get(protect, staffOnly, getAllOrdersAdmin);

// Protected order details (owner or authorized staff only)
router.route('/:id').get(protect, getOrderById);

// Status updates (Admin, Kitchen Staff, or Delivery Staff)
router.route('/:id/status').put(protect, staffOnly, updateOrderStatusAdmin);

module.exports = router;
