const Reservation = require('../models/Reservation');
const { createNotification } = require('../services/notificationService');
const sendEmail = require('../utils/sendEmail');

// @desc    Create a table reservation
// @route   POST /api/reservations
// @access  Public (Optional Auth)
exports.createReservation = async (req, res, next) => {
  try {
    const {
      customerName,
      customerEmail,
      customerPhone,
      date,
      time,
      guests,
      tableArea,
      specialRequests
    } = req.body;

    const reservation = await Reservation.create({
      user: req.user ? req.user._id : null,
      customerName,
      customerEmail,
      customerPhone,
      date,
      time,
      guests,
      tableArea: tableArea || 'Indoor Lounge',
      specialRequests: specialRequests || '',
      status: 'Pending'
    });

    const io = req.app.get('io');
    await createNotification({
      roleTarget: 'admin',
      type: 'reservation',
      title: `New Table Reservation ${reservation.reservationNumber}`,
      message: `${customerName} booked ${guests} guest(s) on ${date} at ${time} (${reservation.tableArea}).`,
      link: '/admin/reservations',
      io
    });

    try {
      await sendEmail({
        email: customerEmail,
        subject: `ASIA CAFE - Table Reservation Request #${reservation.reservationNumber}`,
        message: `Hello ${customerName},\n\nWe received your reservation request #${reservation.reservationNumber} for ${guests} guests on ${date} at ${time} (${reservation.tableArea}). We will confirm shortly!`
      });
    } catch (err) {
      console.error('Reservation email notice:', err.message);
    }

    res.status(201).json({ success: true, reservation });
  } catch (error) {
    next(error);
  }
};

// @desc    Get logged-in customer's reservations
// @route   GET /api/reservations/my
// @access  Private
exports.getMyReservations = async (req, res, next) => {
  try {
    const reservations = await Reservation.find({ user: req.user._id }).sort('-createdAt');
    res.json({ success: true, count: reservations.length, reservations });
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel reservation by customer or admin
// @route   PUT /api/reservations/:id/cancel
// @access  Private
exports.cancelReservation = async (req, res, next) => {
  try {
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) {
      return res.status(404).json({ success: false, message: 'Reservation not found' });
    }

    const isOwner = reservation.user && reservation.user.toString() === req.user._id.toString();
    if (!isOwner && !['admin', 'super_admin', 'restaurant_admin', 'manager'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    reservation.status = 'Cancelled';
    reservation.cancellationReason = req.body.reason || 'Cancelled by customer';
    await reservation.save();

    res.json({ success: true, reservation });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin: Get all reservations
// @route   GET /api/reservations
// @access  Private/Admin
exports.getAllReservationsAdmin = async (req, res, next) => {
  try {
    const { status } = req.query;
    const query = status && status !== 'all' ? { status } : {};
    const reservations = await Reservation.find(query).sort('-createdAt');
    res.json({ success: true, count: reservations.length, reservations });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin: Update reservation status
// @route   PUT /api/reservations/:id/status
// @access  Private/Admin
exports.updateReservationStatusAdmin = async (req, res, next) => {
  try {
    const { status } = req.body;
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) {
      return res.status(404).json({ success: false, message: 'Reservation not found' });
    }

    reservation.status = status;
    await reservation.save();

    const io = req.app.get('io');
    if (reservation.user) {
      await createNotification({
        user: reservation.user,
        roleTarget: 'customer',
        type: 'reservation',
        title: `Reservation ${reservation.reservationNumber}: ${status}`,
        message: `Your table reservation for ${reservation.date} at ${reservation.time} is now ${status}.`,
        link: '/reservations',
        io
      });
    }

    try {
      await sendEmail({
        email: reservation.customerEmail,
        subject: `ASIA CAFE - Reservation #${reservation.reservationNumber} ${status}`,
        message: `Hello ${reservation.customerName}, your table reservation for ${reservation.guests} guests on ${reservation.date} at ${reservation.time} is now ${status}.`
      });
    } catch (err) {
      console.error('Reservation update email notice:', err.message);
    }

    res.json({ success: true, reservation });
  } catch (error) {
    next(error);
  }
};
