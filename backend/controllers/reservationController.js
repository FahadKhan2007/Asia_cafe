const Reservation = require('../models/Reservation');
const { createNotification } = require('../services/notificationService');
const sendEmail = require('../utils/sendEmail');

const ZONE_CAPACITY = {
  'Indoor Lounge': { maxTables: 6, maxSeats: 24 },
  'Family Hall': { maxTables: 5, maxSeats: 32 },
  'Outdoor Patio': { maxTables: 4, maxSeats: 16 },
  'VIP Booth': { maxTables: 2, maxSeats: 16 }
};

const ACTIVE_STATUSES = ['Pending', 'Confirmed', 'Seated'];

const normalizePhone = (phone = '') => String(phone).replace(/[^\d+]/g, '');

// @desc    Check reservation table availability for a date & party size
// @route   GET /api/reservations/availability
// @access  Public
exports.getReservationAvailability = async (req, res, next) => {
  try {
    const date = String(req.query.date || new Date(Date.now() + 86400000).toISOString().split('T')[0]).trim();
    const guests = Math.max(1, parseInt(req.query.guests, 10) || 2);
    const timeFilter = String(req.query.time || '').trim();

    const activeReservations = await Reservation.find({
      date,
      status: { $in: ACTIVE_STATUSES },
      ...(timeFilter ? { time: timeFilter } : {})
    })
      .select('time tableArea guests')
      .lean();

    const slots = {};
    for (const r of activeReservations) {
      if (!slots[r.time]) slots[r.time] = {};
      if (!slots[r.time][r.tableArea]) slots[r.time][r.tableArea] = { tables: 0, seats: 0 };
      slots[r.time][r.tableArea].tables += 1;
      slots[r.time][r.tableArea].seats += Number(r.guests || 0);
    }

    const buildZoneMap = (slotKey) => {
      const result = {};
      for (const [zone, cap] of Object.entries(ZONE_CAPACITY)) {
        const used = slots[slotKey]?.[zone] || { tables: 0, seats: 0 };
        const tablesRemaining = Math.max(0, cap.maxTables - used.tables);
        const seatsRemaining = Math.max(0, cap.maxSeats - used.seats);
        result[zone] = {
          maxTables: cap.maxTables,
          maxSeats: cap.maxSeats,
          bookedTables: used.tables,
          bookedSeats: used.seats,
          tablesRemaining,
          seatsRemaining,
          available: tablesRemaining > 0 && seatsRemaining >= guests
        };
      }
      return result;
    };

    if (timeFilter) {
      return res.json({
        success: true,
        date,
        time: timeFilter,
        guests,
        zones: buildZoneMap(timeFilter)
      });
    }

    const byTime = {};
    for (const t of Object.keys(slots)) {
      byTime[t] = buildZoneMap(t);
    }

    res.json({
      success: true,
      date,
      guests,
      zoneCapacity: ZONE_CAPACITY,
      byTime
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Public safe lookup by reservationNumber + email
// @route   GET /api/reservations/lookup
// @access  Public
exports.lookupReservation = async (req, res, next) => {
  try {
    const reservationNumber = String(req.query.reservationNumber || '').trim().toUpperCase();
    const email = String(req.query.email || '').trim().toLowerCase();

    if (!reservationNumber || !email) {
      return res.status(400).json({
        success: false,
        message: 'Provide both reservation reference number and booking email.'
      });
    }

    const reservation = await Reservation.findOne({
      reservationNumber,
      customerEmail: email
    }).select('reservationNumber date time guests tableArea status tableAssigned rejectionReason cancellationReason specialRequests createdAt');

    if (!reservation) {
      return res.status(404).json({
        success: false,
        message: 'No matching reservation found for that reference number and email.'
      });
    }

    res.json({ success: true, reservation });
  } catch (error) {
    next(error);
  }
};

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

    const chosenArea = tableArea || 'Indoor Lounge';
    const todayStr = new Date().toISOString().split('T')[0];
    if (String(date) < todayStr) {
      return res.status(400).json({
        success: false,
        message: 'Reservation date cannot be in the past.'
      });
    }

    const normalizedEmail = String(customerEmail || '').trim().toLowerCase();
    const normalizedPhone = normalizePhone(customerPhone);

    // Prevent duplicate reservation by same guest/account at the same date & time
    const existingForSlot = await Reservation.find({
      date,
      time,
      status: { $in: ACTIVE_STATUSES }
    }).lean();

    const duplicate = existingForSlot.find(
      (r) =>
        (req.user && r.user && r.user.toString() === req.user._id.toString()) ||
        r.customerEmail === normalizedEmail ||
        (normalizedPhone && normalizePhone(r.customerPhone) === normalizedPhone)
    );

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: `You already have an active reservation (#${duplicate.reservationNumber}) for ${date} at ${time}.`
      });
    }

    // Check zone capacity for selected date + time
    const zoneCap = ZONE_CAPACITY[chosenArea] || ZONE_CAPACITY['Indoor Lounge'];
    const zoneBookings = existingForSlot.filter((r) => r.tableArea === chosenArea);
    const bookedSeats = zoneBookings.reduce((sum, r) => sum + Number(r.guests || 0), 0);
    const requestedGuests = Number(guests || 1);

    if (zoneBookings.length >= zoneCap.maxTables || bookedSeats + requestedGuests > zoneCap.maxSeats) {
      const remainingSeats = Math.max(0, zoneCap.maxSeats - bookedSeats);
      return res.status(409).json({
        success: false,
        message: `${chosenArea} is full for ${date} at ${time} (${remainingSeats} seats left). Please choose another dining zone or time slot.`
      });
    }

    const reservation = await Reservation.create({
      user: req.user ? req.user._id : null,
      customerName,
      customerEmail: normalizedEmail,
      customerPhone,
      date,
      time,
      guests: requestedGuests,
      tableArea: chosenArea,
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
    const { status, rejectionReason, tableAssigned } = req.body;
    const allowed = Reservation.schema.path('status').enumValues;
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid reservation status' });
    }

    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) {
      return res.status(404).json({ success: false, message: 'Reservation not found' });
    }

    reservation.status = status;
    if (rejectionReason !== undefined) reservation.rejectionReason = String(rejectionReason).slice(0, 300);
    if (tableAssigned !== undefined) reservation.tableAssigned = String(tableAssigned).slice(0, 30);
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
