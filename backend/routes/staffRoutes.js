const express = require('express');
const router = express.Router();
const {
  getAllStaff,
  createStaffMember,
  updateStaffMember,
  deleteStaffMember,
  assignDeliveryRider,
  toggleMyAvailability,
  getMyDeliveries,
  updateDeliveryStatus,
  updateDeliveryLocation,
  getRiderAnalytics
} = require('../controllers/staffController');
const { protect, deliveryOnly, requirePermission } = require('../middleware/authMiddleware');

router.get('/', protect, requirePermission('staff:read'), getAllStaff);
router.post('/', protect, requirePermission('staff:write'), createStaffMember);
router.put('/:id', protect, requirePermission('staff:write'), updateStaffMember);
router.delete('/:id', protect, requirePermission('staff:write'), deleteStaffMember);

router.post('/assign-delivery', protect, requirePermission('orders:write'), assignDeliveryRider);
router.put('/my-availability', protect, deliveryOnly, toggleMyAvailability);
router.get('/my-deliveries', protect, deliveryOnly, getMyDeliveries);
router.put('/deliveries/:id/status', protect, deliveryOnly, updateDeliveryStatus);
router.post('/deliveries/:id/location', protect, deliveryOnly, updateDeliveryLocation);
router.get('/rider-analytics', protect, requirePermission('orders:read', 'staff:read'), getRiderAnalytics);

module.exports = router;
