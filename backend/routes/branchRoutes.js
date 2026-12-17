const express = require('express');
const router = express.Router();
const { protect, requirePermission } = require('../middleware/authMiddleware');
const {
  getBranches,
  createBranch,
  updateBranch,
  getBranchInventory,
  upsertBranchInventory,
  getBranchComparison
} = require('../controllers/branchController');

router.get('/', getBranches);
router.get('/analytics/comparison', protect, requirePermission('reports:read'), getBranchComparison);
router.post('/', protect, requirePermission('settings:write'), createBranch);
router.put('/:id', protect, requirePermission('settings:write'), updateBranch);
router.get('/:id/inventory', protect, requirePermission('inventory:read'), getBranchInventory);
router.put('/:id/inventory', protect, requirePermission('inventory:write'), upsertBranchInventory);

module.exports = router;
