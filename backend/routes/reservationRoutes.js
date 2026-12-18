const express = require('express');
const router = express.Router();
const {
  createReservation,
  getReservationAvailability,
  lookupReservation,
  getMyReservations,
  cancelReservation,
  getAllReservationsAdmin,
  updateReservationStatusAdmin
} = require('../controllers/reservationController');
const { protect, optionalAuth, requirePermission } = require('../middleware/authMiddleware');
const { validate, reservationSchema } = require('../validators/schemas');

router.get('/availability', getReservationAvailability);
router.get('/lookup', lookupReservation);
router.post('/', optionalAuth, validate(reservationSchema), createReservation);
router.get('/my', protect, getMyReservations);
router.put('/:id/cancel', protect, cancelReservation);
router.get('/', protect, requirePermission('reservations:read'), getAllReservationsAdmin);
router.put('/:id/status', protect, requirePermission('reservations:write'), updateReservationStatusAdmin);

module.exports = router;
