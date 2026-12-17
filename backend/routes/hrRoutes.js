const express = require('express');
const router = express.Router();
const { protect, requirePermission } = require('../middleware/authMiddleware');
const {
  clockIn,
  clockOut,
  getAttendance,
  getShifts,
  createShift,
  getLeaveRequests,
  submitLeaveRequest,
  reviewLeaveRequest,
  generatePayroll,
  getPayroll,
  markPayrollPaid
} = require('../controllers/hrController');

router.use(protect);

// Staff & Admin Attendance / Leave
router.post('/attendance/clock-in', clockIn);
router.post('/attendance/clock-out', clockOut);
router.get('/attendance', getAttendance);
router.get('/leave', getLeaveRequests);
router.post('/leave', submitLeaveRequest);

// Admin HR controls
router.get('/shifts', requirePermission('staff:read'), getShifts);
router.post('/shifts', requirePermission('staff:write'), createShift);
router.patch('/leave/:id', requirePermission('staff:write'), reviewLeaveRequest);
router.get('/payroll', requirePermission('staff:read', 'reports:read'), getPayroll);
router.post('/payroll/generate', requirePermission('staff:write'), generatePayroll);
router.patch('/payroll/:id/pay', requirePermission('staff:write'), markPayrollPaid);

module.exports = router;
