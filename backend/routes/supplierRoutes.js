const express = require('express');
const router = express.Router();
const {
  getSuppliers,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  recordPurchase,
  getPurchases,
  getInventoryMovements
} = require('../controllers/supplierController');
const { protect, requirePermission } = require('../middleware/authMiddleware');

router.get('/purchases', protect, requirePermission('inventory:read'), getPurchases);
router.post('/purchases', protect, requirePermission('inventory:write'), recordPurchase);
router.get('/movements', protect, requirePermission('inventory:read'), getInventoryMovements);

router.route('/')
  .get(protect, requirePermission('inventory:read'), getSuppliers)
  .post(protect, requirePermission('inventory:write'), createSupplier);

router.route('/:id')
  .put(protect, requirePermission('inventory:write'), updateSupplier)
  .delete(protect, requirePermission('inventory:write'), deleteSupplier);

module.exports = router;
