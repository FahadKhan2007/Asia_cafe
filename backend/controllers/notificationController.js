const Notification = require('../models/Notification');
const { isAdminRole } = require('../middleware/authMiddleware');

// @desc    Get notifications for logged-in user (or role)
// @route   GET /api/notifications
// @access  Private
exports.getMyNotifications = async (req, res, next) => {
  try {
    const filter = isAdminRole(req.user.role)
      ? { $or: [{ user: req.user._id }, { roleTarget: 'admin' }, { roleTarget: 'all' }] }
      : { $or: [{ user: req.user._id }, { roleTarget: req.user.role }, { roleTarget: 'all' }] };

    const notifications = await Notification.find(filter).sort('-createdAt').limit(50);
    const unreadCount = notifications.filter((n) => !n.isRead).length;

    res.json({
      success: true,
      unreadCount,
      notifications
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark a notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
exports.markNotificationRead = async (req, res, next) => {
  try {
    const notif = await Notification.findByIdAndUpdate(
      req.params.id,
      { isRead: true },
      { new: true }
    );
    res.json({ success: true, notification: notif });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark all notifications as read
// @route   PUT /api/notifications/read-all
// @access  Private
exports.markAllRead = async (req, res, next) => {
  try {
    const filter = isAdminRole(req.user.role)
      ? { $or: [{ user: req.user._id }, { roleTarget: 'admin' }] }
      : { user: req.user._id };

    await Notification.updateMany(filter, { $set: { isRead: true } });
    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin: Send broadcast / promotional notification
// @route   POST /api/notifications/broadcast
// @access  Private/Admin
exports.sendBroadcastAdmin = async (req, res, next) => {
  try {
    const { title, message, type = 'promo', roleTarget = 'all', link = '/offers' } = req.body;
    const notif = await Notification.create({
      roleTarget,
      type,
      title,
      message,
      link
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('notification:new', notif);
    }

    res.status(201).json({ success: true, notification: notif });
  } catch (error) {
    next(error);
  }
};
