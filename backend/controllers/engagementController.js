const ContactMessage = require('../models/ContactMessage');
const Subscriber = require('../models/Subscriber');
const { createNotification } = require('../services/notificationService');
const sendEmail = require('../utils/sendEmail');

// @desc    Submit contact message (persisted in MongoDB)
// @route   POST /api/engagement/contact
// @access  Public
exports.submitContactMessage = async (req, res, next) => {
  try {
    const { name, email, phone = '', subject, message } = req.body;
    const saved = await ContactMessage.create({ name, email, phone, subject, message });

    const io = req.app.get('io');
    await createNotification({
      roleTarget: 'admin',
      type: 'system',
      title: `New Contact Inquiry: ${subject}`,
      message: `${name} (${email}) sent a message.`,
      link: '/admin/notifications',
      io
    });

    try {
      await sendEmail({
        email,
        subject: 'ASIA CAFE - We Received Your Message',
        message: `Hello ${name},\n\nThank you for contacting ASIA CAFE regarding "${subject}". Our team will respond shortly.`
      });
    } catch (err) {
      console.error('Contact ack email:', err.message);
    }

    res.status(201).json({
      success: true,
      message: 'Message submitted successfully. Our team will get back to you soon.',
      contactMessage: saved
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin: List contact messages
// @route   GET /api/engagement/contact
// @access  Private/Admin
exports.getContactMessagesAdmin = async (req, res, next) => {
  try {
    const messages = await ContactMessage.find().sort('-createdAt').limit(100);
    res.json({ success: true, count: messages.length, messages });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin: Update contact message status
// @route   PUT /api/engagement/contact/:id
// @access  Private/Admin
exports.updateContactStatusAdmin = async (req, res, next) => {
  try {
    const msg = await ContactMessage.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { new: true }
    );
    if (!msg) return res.status(404).json({ success: false, message: 'Message not found' });
    res.json({ success: true, message: msg });
  } catch (error) {
    next(error);
  }
};

// @desc    Subscribe to newsletter
// @route   POST /api/engagement/newsletter
// @access  Public
exports.subscribeNewsletter = async (req, res, next) => {
  try {
    const email = req.body.email.toLowerCase().trim();
    const existing = await Subscriber.findOne({ email });

    if (existing) {
      existing.isActive = true;
      await existing.save();
      return res.json({
        success: true,
        alreadySubscribed: true,
        message: 'You are subscribed to ASIA CAFE exclusive deals & updates!'
      });
    }

    const subscriber = await Subscriber.create({ email, isActive: true });
    res.status(201).json({
      success: true,
      message: 'Welcome to ASIA CAFE! Watch your inbox for weekly PKR combos and offers.',
      subscriber
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin: List newsletter subscribers
// @route   GET /api/engagement/newsletter
// @access  Private/Admin
exports.getSubscribersAdmin = async (req, res, next) => {
  try {
    const subscribers = await Subscriber.find().sort('-createdAt').limit(500);
    res.json({ success: true, count: subscribers.length, subscribers });
  } catch (error) {
    next(error);
  }
};
