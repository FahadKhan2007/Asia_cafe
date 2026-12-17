const express = require('express');
const router = express.Router();
const {
  submitContactMessage,
  getContactMessagesAdmin,
  updateContactStatusAdmin,
  subscribeNewsletter,
  getSubscribersAdmin
} = require('../controllers/engagementController');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const { validate, contactSchema, newsletterSchema } = require('../validators/schemas');

router.post('/contact', validate(contactSchema), submitContactMessage);
router.get('/contact', protect, adminOnly, getContactMessagesAdmin);
router.put('/contact/:id', protect, adminOnly, updateContactStatusAdmin);

router.post('/newsletter', validate(newsletterSchema), subscribeNewsletter);
router.get('/newsletter', protect, adminOnly, getSubscribersAdmin);

module.exports = router;
