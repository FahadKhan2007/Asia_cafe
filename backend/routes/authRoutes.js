const express = require('express');
const router = express.Router();
const {
  register,
  login,
  logout,
  logoutAllSessions,
  getMySessions,
  revokeSession,
  sendEmailOtp,
  confirmEmailOtp,
  sendPhoneOtp,
  confirmPhoneOtp,
  setup2FA,
  verifyEnable2FA,
  disable2FA,
  getMe,
  updateProfile,
  changePassword,
  syncSavedCart,
  addRecentlyViewed,
  syncWishlist,
  requestAccountDeletion,
  getLoyaltyHistory,
  addAddress,
  updateAddress,
  deleteAddress,
  forgotPassword,
  resetPassword,
  getAllUsersAdmin,
  getUserOrdersAdmin,
  toggleBlockUserAdmin,
  updateUserRoleAdmin
} = require('../controllers/authController');
const { protect, optionalAuth, requirePermission } = require('../middleware/authMiddleware');
const { validate, registerSchema, loginSchema } = require('../validators/schemas');

router.post('/register', validate(registerSchema), register);
router.post('/login', validate(loginSchema), login);
router.post('/logout', optionalAuth, logout);
router.post('/logout-all', protect, logoutAllSessions);
router.get('/sessions', protect, getMySessions);
router.delete('/sessions/:sessionId', protect, revokeSession);
router.post('/verify/send-email-otp', protect, sendEmailOtp);
router.post('/verify/confirm-email', protect, confirmEmailOtp);
router.post('/verify/send-phone-otp', protect, sendPhoneOtp);
router.post('/verify/confirm-phone', protect, confirmPhoneOtp);
router.post('/2fa/setup', protect, setup2FA);
router.post('/2fa/verify', protect, verifyEnable2FA);
router.post('/2fa/disable', protect, disable2FA);
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);
router.put('/change-password', protect, changePassword);

// Customer convenience persistence & loyalty
router.put('/cart', protect, syncSavedCart);
router.post('/recently-viewed/:productId', protect, addRecentlyViewed);
router.put('/wishlist', protect, syncWishlist);
router.get('/loyalty', protect, getLoyaltyHistory);
router.post('/delete-request', protect, requestAccountDeletion);

// Delivery addresses CRUD
router.post('/addresses', protect, addAddress);
router.put('/addresses/:id', protect, updateAddress);
router.delete('/addresses/:id', protect, deleteAddress);

// Password recovery
router.post('/forgot-password', forgotPassword);
router.put('/reset-password/:resetToken', resetPassword);

// Admin customer management (granular RBAC permissions)
router.get('/users', protect, requirePermission('customers:read'), getAllUsersAdmin);
router.get('/users/:id/orders', protect, requirePermission('customers:read'), getUserOrdersAdmin);
router.put('/users/:id/block', protect, requirePermission('customers:moderate'), toggleBlockUserAdmin);
router.put('/users/:id/role', protect, requirePermission('staff:write'), updateUserRoleAdmin);

module.exports = router;
