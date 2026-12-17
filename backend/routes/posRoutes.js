const express = require('express');
const router = express.Router();
const { protect, requirePermission } = require('../middleware/authMiddleware');
const {
  getCurrentSession,
  getSessions,
  openSession,
  recordCashMovement,
  closeSession,
  getTables,
  updateTableStatus,
  createPosOrder,
  getRecentPosOrders,
  refundPosOrder
} = require('../controllers/posController');

router.use(protect, requirePermission('pos:access', 'orders:write'));

router.get('/session/current', getCurrentSession);
router.get('/sessions', getSessions);
router.post('/session/open', openSession);
router.post('/session/cash-movement', recordCashMovement);
router.post('/session/close', closeSession);

router.get('/tables', getTables);
router.patch('/tables/:id', updateTableStatus);

router.get('/orders/recent', getRecentPosOrders);
router.post('/orders', createPosOrder);
router.post('/orders/:id/refund', requirePermission('payments:refund', 'pos:access'), refundPosOrder);

module.exports = router;
