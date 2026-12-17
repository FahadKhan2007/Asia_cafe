const express = require('express');
const router = express.Router();
const {
  getExpenses,
  createExpense,
  deleteExpense,
  getProfitSummary
} = require('../controllers/expenseController');
const { protect, requirePermission } = require('../middleware/authMiddleware');

router.get('/profit-summary', protect, requirePermission('reports:read'), getProfitSummary);

router.route('/')
  .get(protect, requirePermission('reports:read'), getExpenses)
  .post(protect, requirePermission('settings:write', 'reports:read'), createExpense);

router.delete('/:id', protect, requirePermission('settings:write'), deleteExpense);

module.exports = router;
