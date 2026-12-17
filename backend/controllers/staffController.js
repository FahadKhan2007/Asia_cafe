const Staff = require('../models/Staff');
const User = require('../models/User');
const Delivery = require('../models/Delivery');
const Order = require('../models/Order');
const { notifyOrderStatusChanged } = require('../services/notificationService');
const { STAFF_ROLES } = require('../middleware/authMiddleware');

// @desc    Get all staff profiles
// @route   GET /api/staff
// @access  Private/Admin
exports.getAllStaff = async (req, res, next) => {
  try {
    const { role, status } = req.query;
    const query = {};
    if (role && role !== 'all') query.role = role;
    if (status && status !== 'all') query.status = status;

    const staff = await Staff.find(query)
      .populate('user', 'name email phone role isBlocked avatar')
      .sort('-createdAt');

    res.json({ success: true, count: staff.length, staff });
  } catch (error) {
    next(error);
  }
};

// @desc    Create staff member (creates or upgrades non-blocked User + Staff profile)
// @route   POST /api/staff
// @access  Private/Admin
exports.createStaffMember = async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      phone = '',
      role = 'kitchen_staff',
      department = 'Kitchen',
      vehicleType = 'Bike',
      vehicleNumber = '',
      shift = 'Full Day'
    } = req.body;

    if (!STAFF_ROLES.includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid staff role' });
    }

    // Prevent non-super_admin from creating super_admin
    if (role === 'super_admin' && req.user.role !== 'super_admin') {
      return res.status(403).json({ success: false, message: 'Only super_admin can assign super_admin role' });
    }

    let user = await User.findOne({ email: email.toLowerCase().trim() });
    if (user) {
      const existingProfile = await Staff.findOne({ user: user._id });
      if (existingProfile) {
        return res.status(400).json({ success: false, message: 'A staff profile already exists for this email' });
      }
      user.role = role;
      if (phone) user.phone = phone;
      await user.save();
    } else {
      if (!password || password.length < 6) {
        return res.status(400).json({ success: false, message: 'Password (min 6 chars) is required for new staff user' });
      }
      user = await User.create({
        name,
        email: email.toLowerCase().trim(),
        password,
        phone,
        role
      });
    }

    const staffProfile = await Staff.create({
      user: user._id,
      role,
      department,
      phone: phone || user.phone || '',
      vehicleType,
      vehicleNumber,
      shift,
      status: 'active',
      isAvailable: true
    });

    const populated = await Staff.findById(staffProfile._id).populate('user', 'name email phone role');
    res.status(201).json({ success: true, staff: populated });
  } catch (error) {
    next(error);
  }
};

// @desc    Update staff member details / shift / availability / role
// @route   PUT /api/staff/:id
// @access  Private/Admin
exports.updateStaffMember = async (req, res, next) => {
  try {
    const staff = await Staff.findById(req.params.id);
    if (!staff) {
      return res.status(404).json({ success: false, message: 'Staff profile not found' });
    }

    const { role, department, phone, vehicleType, vehicleNumber, shift, status, isAvailable } = req.body;

    if (role) {
      if (!STAFF_ROLES.includes(role)) {
        return res.status(400).json({ success: false, message: 'Invalid role' });
      }
      if (role === 'super_admin' && req.user.role !== 'super_admin') {
        return res.status(403).json({ success: false, message: 'Only super_admin can promote to super_admin' });
      }
      staff.role = role;
      await User.findByIdAndUpdate(staff.user, { role });
    }

    if (department !== undefined) staff.department = department;
    if (phone !== undefined) staff.phone = phone;
    if (vehicleType !== undefined) staff.vehicleType = vehicleType;
    if (vehicleNumber !== undefined) staff.vehicleNumber = vehicleNumber;
    if (shift !== undefined) staff.shift = shift;
    if (status !== undefined) staff.status = status;
    if (isAvailable !== undefined) staff.isAvailable = Boolean(isAvailable);

    await staff.save();
    const updated = await Staff.findById(staff._id).populate('user', 'name email phone role');
    res.json({ success: true, staff: updated });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete staff profile (downgrades user back to customer)
// @route   DELETE /api/staff/:id
// @access  Private/Admin
exports.deleteStaffMember = async (req, res, next) => {
  try {
    const staff = await Staff.findById(req.params.id);
    if (!staff) {
      return res.status(404).json({ success: false, message: 'Staff profile not found' });
    }

    if (staff.user.toString() === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'Cannot delete your own active admin staff record' });
    }

    await User.findByIdAndUpdate(staff.user, { role: 'customer' });
    await staff.deleteOne();
    res.json({ success: true, message: 'Staff profile removed and user reverted to customer role' });
  } catch (error) {
    next(error);
  }
};

// @desc    Assign delivery rider to an order
// @route   POST /api/staff/assign-delivery
// @access  Private/Admin
exports.assignDeliveryRider = async (req, res, next) => {
  try {
    const { orderId, staffId, deliveryNotes = '' } = req.body;
    const [order, rider] = await Promise.all([Order.findById(orderId), Staff.findById(staffId).populate('user', 'name')]);

    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    if (order.orderType !== 'delivery') {
      return res.status(400).json({
        success: false,
        message: 'Self-pickup and dine-in orders do not require rider assignment.'
      });
    }
    if (!rider) return res.status(404).json({ success: false, message: 'Delivery rider not found' });

    const deliveryOtp = String(Math.floor(1000 + Math.random() * 9000));
    const earningPaisa = Math.max(10000, Math.round((Number(order.shippingPrice) || 150) * 100 * 0.7));

    let delivery = await Delivery.findOne({ order: order._id });
    if (delivery) {
      delivery.rider = rider._id;
      delivery.deliveryNotes = deliveryNotes;
      delivery.assignedAt = new Date();
      delivery.status = 'Assigned';
      delivery.deliveryOtp = delivery.deliveryOtp || deliveryOtp;
      delivery.otpVerified = false;
      delivery.riderEarningPaisa = earningPaisa;
      await delivery.save();
    } else {
      delivery = await Delivery.create({
        order: order._id,
        rider: rider._id,
        deliveryNotes,
        deliveryOtp,
        riderEarningPaisa: earningPaisa,
        status: 'Assigned'
      });
    }

    order.assignedRider = rider._id;
    order.deliveryStatus = 'Assigned';
    await order.save();

    const io = req.app.get('io');
    if (io) {
      io.to('delivery_staff').emit('delivery:assigned', {
        orderId: order._id,
        orderNumber: order.orderNumber,
        riderId: rider._id,
        riderName: rider.user?.name
      });
    }

    res.json({ success: true, delivery });
  } catch (error) {
    next(error);
  }
};

// @desc    Persist & broadcast real rider GPS coordinates (validated WGS84, scoped to assigned rider)
// @route   POST /api/staff/deliveries/:id/location
// @access  Private/Delivery|Admin
exports.updateDeliveryLocation = async (req, res, next) => {
  try {
    const lat = Number(req.body.lat);
    const lng = Number(req.body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return res.status(400).json({ success: false, message: 'Valid GPS coordinates (lat, lng) are required' });
    }

    const delivery = await Delivery.findById(req.params.id).populate('order', 'orderNumber');
    if (!delivery) {
      return res.status(404).json({ success: false, message: 'Delivery task not found' });
    }

    const isAdmin = ['admin', 'super_admin', 'restaurant_admin', 'manager'].includes(req.user.role);
    if (!isAdmin) {
      const staffProfile = await Staff.findOne({ user: req.user._id });
      if (!staffProfile || delivery.rider.toString() !== staffProfile._id.toString()) {
        return res.status(403).json({ success: false, message: 'Forbidden: not assigned to this delivery' });
      }
    }

    const now = new Date();
    delivery.currentLocation = { lat, lng, updatedAt: now };
    delivery.locationHistory = [
      ...(delivery.locationHistory || []).slice(-39),
      { lat, lng, recordedAt: now }
    ];
    await delivery.save();

    const io = req.app.get('io');
    if (io && delivery.order?.orderNumber) {
      const evt = {
        orderNumber: delivery.order.orderNumber,
        lat,
        lng,
        updatedAt: now.toISOString()
      };
      io.to(`order:${delivery.order.orderNumber}`).emit('delivery:location', evt);
      io.to('admin').emit('delivery:location', evt);
    }

    res.json({ success: true, currentLocation: delivery.currentLocation });
  } catch (error) {
    next(error);
  }
};

// @desc    Delivery performance & rider earnings analytics
// @route   GET /api/staff/rider-analytics
// @access  Private/Admin
exports.getRiderAnalytics = async (req, res, next) => {
  try {
    const deliveries = await Delivery.find({})
      .populate({ path: 'rider', populate: { path: 'user', select: 'name phone' } })
      .populate('order', 'totalPrice paymentMethod shippingPrice orderStatus')
      .limit(500);

    const byRider = new Map();
    for (const d of deliveries) {
      const rId = d.rider?._id?.toString() || 'unknown';
      if (!byRider.has(rId)) {
        byRider.set(rId, {
          riderId: rId,
          riderName: d.rider?.user?.name || 'Rider',
          totalAssigned: 0,
          delivered: 0,
          failed: 0,
          earningsPKR: 0,
          codCollectedPKR: 0,
          avgMinutes: 0,
          _durationSum: 0,
          _durationCount: 0
        });
      }
      const stat = byRider.get(rId);
      stat.totalAssigned += 1;
      if (d.status === 'Delivered') {
        stat.delivered += 1;
        stat.earningsPKR += Math.round((Number(d.riderEarningPaisa) || 0) / 100);
        if (d.order?.paymentMethod === 'Cash on Delivery') {
          stat.codCollectedPKR += Math.round(Number(d.order.totalPrice) || 0);
        }
        if (d.pickedUpAt && d.deliveredAt) {
          const mins = Math.max(1, Math.round((new Date(d.deliveredAt) - new Date(d.pickedUpAt)) / 60000));
          stat._durationSum += mins;
          stat._durationCount += 1;
        }
      } else if (d.status === 'Failed') {
        stat.failed += 1;
      }
    }

    const ridersSummary = Array.from(byRider.values()).map((r) => ({
      riderId: r.riderId,
      riderName: r.riderName,
      totalAssigned: r.totalAssigned,
      delivered: r.delivered,
      failed: r.failed,
      earningsPKR: r.earningsPKR,
      codCollectedPKR: r.codCollectedPKR,
      avgMinutes: r._durationCount > 0 ? Math.round(r._durationSum / r._durationCount) : null
    }));

    res.json({ success: true, riders: ridersSummary });
  } catch (error) {
    next(error);
  }
};

// @desc    Rider toggles own availability status
// @route   PUT /api/staff/my-availability
// @access  Private/Delivery
exports.toggleMyAvailability = async (req, res, next) => {
  try {
    const staffProfile = await Staff.findOne({ user: req.user._id });
    if (!staffProfile) {
      return res.status(404).json({ success: false, message: 'Staff profile not found for this account' });
    }
    staffProfile.isAvailable =
      req.body.isAvailable !== undefined ? Boolean(req.body.isAvailable) : !staffProfile.isAvailable;
    await staffProfile.save();
    res.json({ success: true, isAvailable: staffProfile.isAvailable, staff: staffProfile });
  } catch (error) {
    next(error);
  }
};

// @desc    Delivery Staff Portal: Get deliveries assigned to logged-in rider (or all for admin)
// @route   GET /api/staff/my-deliveries
// @access  Private/Delivery|Admin
exports.getMyDeliveries = async (req, res, next) => {
  try {
    const staffProfile = await Staff.findOne({ user: req.user._id });
    const isAdmin = ['admin', 'super_admin', 'restaurant_admin', 'manager'].includes(req.user.role);

    const query = isAdmin ? {} : staffProfile ? { rider: staffProfile._id } : { _id: null };

    const rawDeliveries = await Delivery.find(query)
      .populate({
        path: 'order',
        select: 'orderNumber customerInfo shippingAddress orderItems totalPrice paymentMethod isPaid orderStatus deliveryStatus createdAt orderType'
      })
      .populate({
        path: 'rider',
        populate: { path: 'user', select: 'name phone' }
      })
      .sort('-createdAt')
      .limit(100);

    // Mask unnecessary customer email PII AND hide deliveryOtp from non-admin riders
    const deliveries = rawDeliveries.map((d) => {
      const obj = d.toObject();
      if (!isAdmin) {
        if (obj.order?.customerInfo) delete obj.order.customerInfo.email;
        delete obj.deliveryOtp;
      }
      return obj;
    });

    const codCollectedPKR = deliveries
      .filter((d) => d.status === 'Delivered' && d.order?.paymentMethod === 'Cash on Delivery')
      .reduce((sum, d) => sum + (Number(d.order?.totalPrice) || 0), 0);

    const totalEarningsPKR = deliveries
      .filter((d) => d.status === 'Delivered')
      .reduce((sum, d) => sum + Math.round((Number(d.riderEarningPaisa) || 0) / 100), 0);

    res.json({
      success: true,
      count: deliveries.length,
      riderAvailable: staffProfile ? staffProfile.isAvailable : true,
      codCollectedPKR: Math.round(codCollectedPKR),
      totalEarningsPKR,
      deliveries
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delivery Rider updates delivery progress (strictly scoped to assigned rider + syncs Order state)
// @route   PUT /api/staff/deliveries/:id/status
// @access  Private/Delivery|Admin
exports.updateDeliveryStatus = async (req, res, next) => {
  try {
    const { status, proofNote = '', proofImageUrl = '', otp = '', bypassOtp = false } = req.body;
    const delivery = await Delivery.findById(req.params.id).populate('order');
    if (!delivery) {
      return res.status(404).json({ success: false, message: 'Delivery task not found' });
    }

    const isAdmin = ['admin', 'super_admin', 'restaurant_admin', 'manager'].includes(req.user.role);
    if (!isAdmin) {
      const staffProfile = await Staff.findOne({ user: req.user._id });
      if (!staffProfile || delivery.rider.toString() !== staffProfile._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: you can only update deliveries assigned to your rider profile'
        });
      }
    }

    if (status === 'Delivered' && delivery.deliveryOtp) {
      const allowBypass = isAdmin && bypassOtp === true;
      if (!allowBypass && String(otp || '').trim() !== String(delivery.deliveryOtp).trim()) {
        return res.status(400).json({
          success: false,
          message: 'Valid 4-digit customer Delivery OTP is required to confirm delivery'
        });
      }
      delivery.otpVerified = true;
    }

    delivery.status = status;
    if (proofNote) delivery.proofNote = proofNote;
    if (proofImageUrl) delivery.proofImageUrl = String(proofImageUrl).trim();
    if (status === 'Picked Up') delivery.pickedUpAt = new Date();
    if (status === 'Delivered') delivery.deliveredAt = new Date();
    await delivery.save();

    const order = await Order.findById(delivery.order?._id || delivery.order);
    if (order) {
      const deliveryStateMap = {
        Assigned: 'Assigned',
        'Picked Up': 'Picked Up',
        'In Transit': 'Picked Up',
        Arrived: 'Arriving',
        Delivered: 'Delivered',
        Failed: 'Failed'
      };
      if (deliveryStateMap[status]) {
        order.deliveryStatus = deliveryStateMap[status];
      }

      const statusMap = {
        'Picked Up': 'Out for Delivery',
        'In Transit': 'Out for Delivery',
        Arrived: 'Arriving',
        Delivered: 'Delivered'
      };
      const nextOrderStatus = statusMap[status];
      if (nextOrderStatus && order.orderStatus !== nextOrderStatus) {
        const previousStatus = order.orderStatus;
        order.orderStatus = nextOrderStatus;
        order.statusTimeline.push({
          status: nextOrderStatus,
          previousStatus,
          updatedBy: req.user._id,
          updatedByName: req.user.name,
          note: proofNote || `Delivery update: ${status}`
        });

        if (nextOrderStatus === 'Delivered') {
          order.isDelivered = true;
          order.deliveredAt = new Date();
          if (order.paymentMethod === 'Cash on Delivery' && !order.isPaid) {
            order.isPaid = true;
            order.paidAt = new Date();
            order.paymentStatus = 'Paid';
          }
        }
      } else if (status === 'Failed') {
        order.statusTimeline.push({
          status: order.orderStatus,
          previousStatus: order.orderStatus,
          updatedBy: req.user._id,
          updatedByName: req.user.name,
          note: `Delivery Failed: ${proofNote || 'Customer unreachable'}`
        });
      }

      await order.save();
      const io = req.app.get('io');
      if (nextOrderStatus) await notifyOrderStatusChanged(order, nextOrderStatus, io);
    }

    res.json({ success: true, delivery });
  } catch (error) {
    next(error);
  }
};

// @desc    Persist & broadcast real rider GPS coordinates (validated WGS84, scoped to assigned rider)
// @route   POST /api/staff/deliveries/:id/location
// @access  Private/Delivery|Admin
exports.updateDeliveryLocation = async (req, res, next) => {
  try {
    const lat = Number(req.body.lat);
    const lng = Number(req.body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return res.status(400).json({ success: false, message: 'Valid GPS coordinates (lat, lng) are required' });
    }

    const delivery = await Delivery.findById(req.params.id).populate('order', 'orderNumber');
    if (!delivery) {
      return res.status(404).json({ success: false, message: 'Delivery task not found' });
    }

    const isAdmin = ['admin', 'super_admin', 'restaurant_admin', 'manager'].includes(req.user.role);
    if (!isAdmin) {
      const staffProfile = await Staff.findOne({ user: req.user._id });
      if (!staffProfile || delivery.rider.toString() !== staffProfile._id.toString()) {
        return res.status(403).json({ success: false, message: 'Forbidden: not assigned to this delivery' });
      }
    }

    const now = new Date();
    delivery.currentLocation = { lat, lng, updatedAt: now };
    delivery.locationHistory = [
      ...(delivery.locationHistory || []).slice(-39),
      { lat, lng, recordedAt: now }
    ];
    await delivery.save();

    const io = req.app.get('io');
    if (io && delivery.order?.orderNumber) {
      const evt = {
        orderNumber: delivery.order.orderNumber,
        lat,
        lng,
        updatedAt: now.toISOString()
      };
      io.to(`order:${delivery.order.orderNumber}`).emit('delivery:location', evt);
      io.to('admin').emit('delivery:location', evt);
    }

    res.json({ success: true, currentLocation: delivery.currentLocation });
  } catch (error) {
    next(error);
  }
};

// @desc    Delivery performance & rider earnings analytics
// @route   GET /api/staff/rider-analytics
// @access  Private/Admin
exports.getRiderAnalytics = async (req, res, next) => {
  try {
    const deliveries = await Delivery.find({})
      .populate({ path: 'rider', populate: { path: 'user', select: 'name phone' } })
      .populate('order', 'totalPrice paymentMethod shippingPrice orderStatus')
      .limit(500);

    const byRider = new Map();
    for (const d of deliveries) {
      const rId = d.rider?._id?.toString() || 'unknown';
      if (!byRider.has(rId)) {
        byRider.set(rId, {
          riderId: rId,
          riderName: d.rider?.user?.name || 'Rider',
          totalAssigned: 0,
          delivered: 0,
          failed: 0,
          earningsPKR: 0,
          codCollectedPKR: 0,
          avgMinutes: 0,
          _durationSum: 0,
          _durationCount: 0
        });
      }
      const stat = byRider.get(rId);
      stat.totalAssigned += 1;
      if (d.status === 'Delivered') {
        stat.delivered += 1;
        stat.earningsPKR += Math.round((Number(d.riderEarningPaisa) || 0) / 100);
        if (d.order?.paymentMethod === 'Cash on Delivery') {
          stat.codCollectedPKR += Math.round(Number(d.order.totalPrice) || 0);
        }
        if (d.pickedUpAt && d.deliveredAt) {
          const mins = Math.max(1, Math.round((new Date(d.deliveredAt) - new Date(d.pickedUpAt)) / 60000));
          stat._durationSum += mins;
          stat._durationCount += 1;
        }
      } else if (d.status === 'Failed') {
        stat.failed += 1;
      }
    }

    const ridersSummary = Array.from(byRider.values()).map((r) => ({
      riderId: r.riderId,
      riderName: r.riderName,
      totalAssigned: r.totalAssigned,
      delivered: r.delivered,
      failed: r.failed,
      earningsPKR: r.earningsPKR,
      codCollectedPKR: r.codCollectedPKR,
      avgMinutes: r._durationCount > 0 ? Math.round(r._durationSum / r._durationCount) : null
    }));

    res.json({ success: true, riders: ridersSummary });
  } catch (error) {
    next(error);
  }
};
