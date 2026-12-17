const express = require('express');
const router = express.Router();
const { getTenants, createTenant, updateTenant } = require('../controllers/tenantController');
const { protect, requirePermission } = require('../middleware/authMiddleware');

router.route('/')
  .get(protect, requirePermission('tenants:manage'), getTenants)
  .post(protect, requirePermission('tenants:manage'), createTenant);

router.put('/:id', protect, requirePermission('tenants:manage'), updateTenant);

module.exports = router;
