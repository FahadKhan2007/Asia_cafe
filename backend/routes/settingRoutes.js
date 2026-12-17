const express = require('express');
const router = express.Router();
const {
  getSettings,
  updateSettings
} = require('../controllers/settingController');
const { protect, requirePermission } = require('../middleware/authMiddleware');

router.route('/')
  .get(getSettings)
  .put(protect, requirePermission('settings:write'), updateSettings);

module.exports = router;

