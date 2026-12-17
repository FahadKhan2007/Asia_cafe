const express = require('express');
const router = express.Router();
const {
  getInventory,
  createInventoryItem,
  updateInventoryItem,
  adjustInventoryStock,
  deleteInventoryItem,
  addBatch,
  getExpiringBatches,
  getStockTransfers,
  createStockTransfer,
  completeStockTransfer,
  reconcileStock,
  getReconciliations
} = require('../controllers/inventoryController');
const { protect, requirePermission } = require('../middleware/authMiddleware');

router.get('/', protect, requirePermission('inventory:read'), getInventory);
router.get('/expiring', protect, requirePermission('inventory:read'), getExpiringBatches);
router.get('/transfers', protect, requirePermission('inventory:read'), getStockTransfers);
router.post('/transfers', protect, requirePermission('inventory:write'), createStockTransfer);
router.patch('/transfers/:id/complete', protect, requirePermission('inventory:write'), completeStockTransfer);
router.get('/reconciliations', protect, requirePermission('inventory:read'), getReconciliations);
router.post('/reconcile', protect, requirePermission('inventory:write'), reconcileStock);

router.post('/', protect, requirePermission('inventory:write'), createInventoryItem);
router.post('/:id/batches', protect, requirePermission('inventory:write'), addBatch);
router.put('/:id', protect, requirePermission('inventory:write'), updateInventoryItem);
router.patch('/:id/adjust', protect, requirePermission('inventory:write', 'inventory:read'), adjustInventoryStock);
router.delete('/:id', protect, requirePermission('inventory:write'), deleteInventoryItem);

module.exports = router;
