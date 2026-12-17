const express = require('express');
const router = express.Router();
const {
  getAllCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory
} = require('../controllers/categoryController');
const { protect, requirePermission } = require('../middleware/authMiddleware');

router.route('/')
  .get(getAllCategories)
  .post(protect, requirePermission('categories:write'), createCategory);

router.route('/:identifier')
  .get(getCategory);

router.route('/:id')
  .put(protect, requirePermission('categories:write'), updateCategory)
  .delete(protect, requirePermission('categories:write'), deleteCategory);

module.exports = router;

