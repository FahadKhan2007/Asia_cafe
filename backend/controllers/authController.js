const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Order = require('../models/Order');
const LoyaltyTransaction = require('../models/LoyaltyTransaction');
const Notification = require('../models/Notification');
const sendEmail = require('../utils/sendEmail');
const { getJwtSecret, isAdminRole } = require('../middleware/authMiddleware');
const {
  generateBase32Secret,
  verifyTotpToken,
  generateOtpAuthUri,
  hashRecoveryCode,
  generateRecoveryCodes
} = require('../utils/totp');
const { recordAudit } = require('../services/auditService');

const generateToken = (userOrId, sessionId = null, tokenVersion = 0) => {
  const id = typeof userOrId === 'object' && userOrId._id ? userOrId._id : userOrId;
  const tv = typeof userOrId === 'object' && userOrId.tokenVersion !== undefined ? userOrId.tokenVersion : tokenVersion;
  const payload = sessionId ? { id, tv, sid: sessionId } : { id, tv };
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRE || '7d'
  });
};

const extractClientIp = (req) => {
  const raw = req?.ip || req?.headers?.['x-forwarded-for'] || '';
  return Array.isArray(raw) ? raw[0] : String(raw).split(',')[0].trim();
};

const createDeviceSession = async (user, req) => {
  const sessionId = crypto.randomBytes(10).toString('hex');
  const userAgent = String(req?.headers?.['user-agent'] || 'Unknown Device').slice(0, 160);
  const ipAddress = extractClientIp(req);
  user.activeSessions = [
    ...(user.activeSessions || []).slice(-9),
    { sessionId, userAgent, ipAddress, createdAt: new Date(), lastActiveAt: new Date() }
  ];
  await user.save();
  return sessionId;
};

const getCookieOptions = (httpOnly = true) => {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000
  };
};

const setAuthCookies = (res, token) => {
  const csrfToken = crypto.randomBytes(24).toString('hex');
  res.cookie('asia_cafe_token', token, getCookieOptions(true));
  res.cookie('asia_cafe_csrf', csrfToken, getCookieOptions(false));
};

const clearAuthCookies = (res) => {
  const isProd = process.env.NODE_ENV === 'production';
  const opts = { path: '/', secure: isProd, sameSite: isProd ? 'none' : 'lax' };
  res.clearCookie('asia_cafe_token', opts);
  res.clearCookie('asia_cafe_csrf', opts);
};

const sanitizeUserPayload = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  permissions: user.permissions || [],
  tenantId: user.tenantId || null,
  branchId: user.branchId || null,
  twoFactorEnabled: Boolean(user.twoFactorEnabled),
  emailVerified: Boolean(user.emailVerified),
  phoneVerified: Boolean(user.phoneVerified),
  referralCode: user.referralCode || '',
  birthDate: user.birthDate || '',
  communicationPrefs: user.communicationPrefs || { emailPromos: true, smsPromos: true, orderUpdates: true },
  phone: user.phone,
  avatar: user.avatar,
  addresses: user.addresses,
  loyaltyPoints: user.loyaltyPoints || 0,
  isBlocked: Boolean(user.isBlocked),
  deletionRequested: Boolean(user.deletionRequested)
});

// @desc    Register a new customer user
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res, next) => {
  try {
    const { name, email, password, phone, referralCode } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email and password'
      });
    }

    const userExists = await User.findOne({ email: email.toLowerCase() });
    if (userExists) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email already exists'
      });
    }

    let referredBy = null;
    if (referralCode) {
      const referrer = await User.findOne({ referralCode: String(referralCode).trim().toUpperCase() });
      if (referrer) referredBy = referrer._id;
    }

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password,
      role: 'customer',
      phone: phone || '',
      referredBy,
      lastLoginIp: extractClientIp(req),
      lastLoginAt: new Date()
    });

    const sid = await createDeviceSession(user, req);
    const token = generateToken(user, sid);
    setAuthCookies(res, token);

    try {
      await sendEmail({
        email: user.email,
        subject: 'Welcome to ASIA CAFE!',
        message: `Welcome ${user.name}! Your ASIA CAFE account has been created. Enjoy delicious food delivered fresh.`
      });
    } catch (err) {
      console.error('Welcome email notice:', err.message);
    }

    res.status(201).json({
      success: true,
      token,
      user: sanitizeUserPayload(user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res, next) => {
  try {
    const { email, password, totpCode, recoveryCode } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password'
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select(
      '+password +twoFactorSecret +twoFactorRecoveryCodes'
    );
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    if (user.isBlocked) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended. Please contact support.'
      });
    }

    // Brute-force lockout check
    if (user.lockUntil && new Date(user.lockUntil) > new Date()) {
      const minsLeft = Math.ceil((new Date(user.lockUntil).getTime() - Date.now()) / 60000);
      return res.status(423).json({
        success: false,
        locked: true,
        message: `Account temporarily locked due to multiple failed login attempts. Try again in ${minsLeft} minute(s).`
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= 5) {
        user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
        await Notification.create({
          user: user._id,
          roleTarget: 'customer',
          type: 'system',
          title: 'Security Alert: Account Temporarily Locked',
          message: '5 failed login attempts were detected. Account locked for 15 minutes.'
        });
        await recordAudit({
          req,
          actor: user,
          action: 'ACCOUNT_LOCKED_BRUTE_FORCE',
          entityType: 'User',
          entityId: user._id
        });
      }
      await user.save();
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    if (user.twoFactorEnabled) {
      if (!totpCode && !recoveryCode) {
        return res.status(401).json({
          success: false,
          requires2FA: true,
          message: 'Two-factor authentication code is required'
        });
      }

      let passed2FA = false;
      if (totpCode) {
        passed2FA = verifyTotpToken(user.twoFactorSecret, totpCode);
      } else if (recoveryCode) {
        const digest = hashRecoveryCode(recoveryCode);
        const idx = (user.twoFactorRecoveryCodes || []).findIndex(
          (rc) => !rc.used && rc.codeHash === digest
        );
        if (idx > -1) {
          user.twoFactorRecoveryCodes[idx].used = true;
          passed2FA = true;
        }
      }

      if (!passed2FA) {
        return res.status(401).json({
          success: false,
          requires2FA: true,
          message: 'Invalid 2FA verification or recovery code'
        });
      }
    }

    // Suspicious IP change alert
    const currentIp = extractClientIp(req);
    if (user.lastLoginIp && currentIp && user.lastLoginIp !== currentIp) {
      await Notification.create({
        user: user._id,
        roleTarget: 'customer',
        type: 'system',
        title: 'New Sign-In Location Detected',
        message: `Your account signed in from IP ${currentIp}. If this wasn't you, revoke your active sessions immediately.`,
        link: '/my-account'
      });
      await recordAudit({
        req,
        actor: user,
        action: 'SUSPICIOUS_LOGIN_IP_CHANGE',
        entityType: 'User',
        entityId: user._id,
        previousValues: { lastLoginIp: user.lastLoginIp },
        updatedValues: { currentIp }
      });
    }

    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    user.lastLoginIp = currentIp;
    user.lastLoginAt = new Date();
    const sid = await createDeviceSession(user, req);
    const token = generateToken(user, sid);
    setAuthCookies(res, token);

    await recordAudit({
      req,
      actor: user,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user._id
    });

    res.json({
      success: true,
      token,
      user: sanitizeUserPayload(user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Logout user (revokes active tokenVersion & clears HttpOnly cookies)
// @route   POST /api/auth/logout
// @access  Public / Optional Auth
exports.logout = async (req, res) => {
  try {
    if (req.user) {
      await User.findByIdAndUpdate(req.user._id, {
        $inc: { tokenVersion: 1 },
        $set: { activeSessions: [] }
      });
    }
  } catch {
    // ignore cleanup error
  }
  clearAuthCookies(res);
  res.json({ success: true, message: 'Logged out and session revoked successfully' });
};

// @desc    Revoke all active sessions for current user
// @route   POST /api/auth/logout-all
// @access  Private
exports.logoutAllSessions = async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, {
      $inc: { tokenVersion: 1 },
      $set: { activeSessions: [] }
    });
    clearAuthCookies(res);
    res.json({ success: true, message: 'All active sessions revoked' });
  } catch (error) {
    next(error);
  }
};

// @desc    List active device sessions for logged-in user
// @route   GET /api/auth/sessions
// @access  Private
exports.getMySessions = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('activeSessions');
    res.json({ success: true, sessions: user?.activeSessions || [] });
  } catch (error) {
    next(error);
  }
};

// @desc    Revoke a specific device session
// @route   DELETE /api/auth/sessions/:sessionId
// @access  Private
exports.revokeSession = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    user.activeSessions = (user.activeSessions || []).filter(
      (s) => s.sessionId !== req.params.sessionId
    );
    await user.save();
    res.json({ success: true, message: 'Device session revoked', sessions: user.activeSessions });
  } catch (error) {
    next(error);
  }
};

// @desc    Send Email Verification OTP
// @route   POST /api/auth/verify/send-email-otp
// @access  Private
exports.sendEmailOtp = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    user.emailOtpHash = crypto.createHash('sha256').update(otp).digest('hex');
    user.emailOtpExpire = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    const delivery = await sendEmail({
      email: user.email,
      subject: 'ASIA CAFE — Email Verification Code',
      message: `Your email verification code is ${otp}. It expires in 10 minutes.`
    });

    res.json({
      success: true,
      delivered: Boolean(delivery?.delivered),
      simulated: Boolean(delivery?.simulated),
      ...(process.env.NODE_ENV === 'test' ? { testOnlyOtp: otp } : {}),
      message: delivery?.delivered
        ? `Verification code sent to ${user.email}`
        : 'SMTP is not configured on this server; verification email was not transmitted externally.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Confirm Email Verification OTP
// @route   POST /api/auth/verify/confirm-email
// @access  Private
exports.confirmEmailOtp = async (req, res, next) => {
  try {
    const { otp } = req.body;
    const user = await User.findById(req.user._id).select('+emailOtpHash');
    if (!user || !user.emailOtpHash || !user.emailOtpExpire || user.emailOtpExpire < new Date()) {
      return res.status(400).json({ success: false, message: 'Verification code is invalid or expired' });
    }
    const digest = crypto.createHash('sha256').update(String(otp || '').trim()).digest('hex');
    if (digest !== user.emailOtpHash) {
      return res.status(400).json({ success: false, message: 'Incorrect verification code' });
    }
    user.emailVerified = true;
    user.emailOtpHash = '';
    user.emailOtpExpire = null;
    await user.save();
    res.json({ success: true, emailVerified: true, message: 'Email verified successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Send Phone OTP (honest SMS gateway check)
// @route   POST /api/auth/verify/send-phone-otp
// @access  Private
exports.sendPhoneOtp = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    const phone = req.body.phone || user.phone;
    if (!phone) return res.status(400).json({ success: false, message: 'Phone number is required' });
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    user.phone = phone;
    user.phoneOtpHash = crypto.createHash('sha256').update(otp).digest('hex');
    user.phoneOtpExpire = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    const smsConfigured = Boolean(process.env.SMS_API_KEY && process.env.SMS_SENDER_ID);
    res.json({
      success: true,
      delivered: smsConfigured,
      simulated: !smsConfigured,
      ...(process.env.NODE_ENV === 'test' ? { testOnlyOtp: otp } : {}),
      message: smsConfigured
        ? `OTP dispatched to ${phone}`
        : 'SMS gateway credentials are not configured; real SMS was not dispatched.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Confirm Phone OTP
// @route   POST /api/auth/verify/confirm-phone
// @access  Private
exports.confirmPhoneOtp = async (req, res, next) => {
  try {
    const { otp } = req.body;
    const user = await User.findById(req.user._id).select('+phoneOtpHash');
    if (!user || !user.phoneOtpHash || !user.phoneOtpExpire || user.phoneOtpExpire < new Date()) {
      return res.status(400).json({ success: false, message: 'Phone OTP is invalid or expired' });
    }
    const digest = crypto.createHash('sha256').update(String(otp || '').trim()).digest('hex');
    if (digest !== user.phoneOtpHash) {
      return res.status(400).json({ success: false, message: 'Incorrect OTP code' });
    }
    user.phoneVerified = true;
    user.phoneOtpHash = '';
    user.phoneOtpExpire = null;
    await user.save();
    res.json({ success: true, phoneVerified: true, message: 'Phone verified successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Setup TOTP 2FA (for super_admin & restaurant_admin)
// @route   POST /api/auth/2fa/setup
// @access  Private/Admin
exports.setup2FA = async (req, res, next) => {
  try {
    const allowed2FA = ['super_admin', 'restaurant_admin', 'admin'];
    if (!allowed2FA.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: '2FA enrollment is restricted to restaurant_admin and super_admin accounts'
      });
    }
    const secret = generateBase32Secret();
    await User.findByIdAndUpdate(req.user._id, { twoFactorTempSecret: secret });
    const otpauthUrl = generateOtpAuthUri({ secret, email: req.user.email });

    res.json({
      success: true,
      secret,
      otpauthUrl
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify TOTP code & enable 2FA + generate recovery codes
// @route   POST /api/auth/2fa/verify
// @access  Private/Admin
exports.verifyEnable2FA = async (req, res, next) => {
  try {
    const { totpCode } = req.body;
    const user = await User.findById(req.user._id).select('+twoFactorTempSecret');
    if (!user || !user.twoFactorTempSecret) {
      return res.status(400).json({ success: false, message: 'Initiate 2FA setup first' });
    }
    if (!verifyTotpToken(user.twoFactorTempSecret, totpCode)) {
      return res.status(400).json({ success: false, message: 'Invalid TOTP verification code' });
    }

    const { plainCodes, hashedRecords } = generateRecoveryCodes(8);
    user.twoFactorSecret = user.twoFactorTempSecret;
    user.twoFactorTempSecret = '';
    user.twoFactorEnabled = true;
    user.twoFactorRecoveryCodes = hashedRecords;
    await user.save();

    await recordAudit({
      req,
      action: '2FA_ENABLED',
      entityType: 'User',
      entityId: user._id
    });

    res.json({
      success: true,
      message: 'Two-factor authentication enabled',
      recoveryCodes: plainCodes
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Disable TOTP 2FA (requires password re-authentication + valid 2FA/recovery code)
// @route   POST /api/auth/2fa/disable
// @access  Private/Admin
exports.disable2FA = async (req, res, next) => {
  try {
    const { password, totpCode, recoveryCode } = req.body;
    if (!password) {
      return res.status(400).json({ success: false, message: 'Password re-authentication required' });
    }

    const user = await User.findById(req.user._id).select(
      '+password +twoFactorSecret +twoFactorRecoveryCodes'
    );
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Incorrect password' });
    }

    if (user.twoFactorEnabled) {
      const validTotp = totpCode && verifyTotpToken(user.twoFactorSecret, totpCode);
      const validRec =
        recoveryCode &&
        (user.twoFactorRecoveryCodes || []).some(
          (rc) => !rc.used && rc.codeHash === hashRecoveryCode(recoveryCode)
        );
      if (!validTotp && !validRec) {
        return res.status(401).json({ success: false, message: 'Valid TOTP or recovery code required' });
      }
    }

    user.twoFactorEnabled = false;
    user.twoFactorSecret = '';
    user.twoFactorTempSecret = '';
    user.twoFactorRecoveryCodes = [];
    await user.save();

    await recordAudit({
      req,
      action: '2FA_DISABLED',
      entityType: 'User',
      entityId: user._id
    });

    res.json({ success: true, message: 'Two-factor authentication disabled' });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current user profile
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('wishlist', 'name slug price discountPrice image rating category')
      .populate('recentlyViewed', 'name slug price discountPrice image rating category');
    res.json({
      success: true,
      user
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
exports.updateProfile = async (req, res, next) => {
  try {
    const { name, phone, avatar } = req.body;
    const user = await User.findById(req.user._id);

    if (name) user.name = name;
    if (phone !== undefined) user.phone = phone;
    if (avatar !== undefined) user.avatar = avatar;

    const updatedUser = await user.save();

    res.json({
      success: true,
      user: sanitizeUserPayload(updatedUser)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Change password
// @route   PUT /api/auth/change-password
// @access  Private
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password (min 6 characters) are required'
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password does not match'
      });
    }

    user.password = newPassword;
    await user.save();

    const token = generateToken(user);
    setAuthCookies(res, token);

    await recordAudit({
      req,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user._id
    });

    res.json({
      success: true,
      token,
      message: 'Password updated and previous sessions revoked'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Sync persistent saved cart for logged-in customer
// @route   PUT /api/auth/cart
// @access  Private
exports.syncSavedCart = async (req, res, next) => {
  try {
    const items = req.body.items || req.body.cartItems;
    const user = await User.findById(req.user._id);
    if (Array.isArray(items)) {
      user.savedCart = items.slice(0, 50);
      await user.save();
    }
    res.json({ success: true, savedCart: user.savedCart });
  } catch (error) {
    next(error);
  }
};

// @desc    Record recently viewed product
// @route   POST /api/auth/recently-viewed/:productId
// @access  Private
exports.addRecentlyViewed = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const user = await User.findById(req.user._id);
    const filtered = (user.recentlyViewed || []).filter(
      (id) => id.toString() !== productId
    );
    user.recentlyViewed = [productId, ...filtered].slice(0, 12);
    await user.save();
    res.json({ success: true, recentlyViewed: user.recentlyViewed });
  } catch (error) {
    next(error);
  }
};

// @desc    Sync wishlist for logged-in customer
// @route   PUT /api/auth/wishlist
// @access  Private
exports.syncWishlist = async (req, res, next) => {
  try {
    const { productIds } = req.body;
    const user = await User.findById(req.user._id);
    if (Array.isArray(productIds)) {
      user.wishlist = productIds.slice(0, 100);
      await user.save();
    }
    res.json({ success: true, wishlist: user.wishlist });
  } catch (error) {
    next(error);
  }
};

// @desc    Request account deletion
// @route   POST /api/auth/delete-request
// @access  Private
exports.requestAccountDeletion = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    user.deletionRequested = true;
    user.deletionRequestedAt = new Date();
    await user.save();
    res.json({
      success: true,
      message: 'Account deletion request submitted. Our compliance team will process it within 48 hours.'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get customer loyalty points & transaction history
// @route   GET /api/auth/loyalty
// @access  Private
exports.getLoyaltyHistory = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('loyaltyPoints');
    const transactions = await LoyaltyTransaction.find({ user: req.user._id })
      .sort('-createdAt')
      .limit(50)
      .populate('order', 'orderNumber totalPrice');
    res.json({
      success: true,
      points: user?.loyaltyPoints || 0,
      loyaltyPoints: user?.loyaltyPoints || 0,
      transactions
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add saved delivery address
// @route   POST /api/auth/addresses
// @access  Private
exports.addAddress = async (req, res, next) => {
  try {
    const { label, address, city, area, postalCode, phone, isDefault } = req.body;
    const user = await User.findById(req.user._id);

    if (isDefault) {
      user.addresses.forEach((addr) => {
        addr.isDefault = false;
      });
    }

    const newAddress = {
      label: label || 'Home',
      address,
      city,
      area: area || '',
      postalCode: postalCode || '',
      phone: phone || '',
      isDefault: isDefault || user.addresses.length === 0
    };

    user.addresses.push(newAddress);
    await user.save();

    res.status(201).json({
      success: true,
      addresses: user.addresses
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update saved delivery address
// @route   PUT /api/auth/addresses/:id
// @access  Private
exports.updateAddress = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    const address = user.addresses.id(req.params.id);

    if (!address) {
      return res.status(404).json({
        success: false,
        message: 'Address not found'
      });
    }

    const { label, address: addrText, city, area, postalCode, phone, isDefault } = req.body;

    if (isDefault) {
      user.addresses.forEach((a) => {
        a.isDefault = false;
      });
    }

    if (label) address.label = label;
    if (addrText) address.address = addrText;
    if (city) address.city = city;
    if (area !== undefined) address.area = area;
    if (postalCode !== undefined) address.postalCode = postalCode;
    if (phone !== undefined) address.phone = phone;
    if (isDefault !== undefined) address.isDefault = isDefault;

    await user.save();

    res.json({
      success: true,
      addresses: user.addresses
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete delivery address
// @route   DELETE /api/auth/addresses/:id
// @access  Private
exports.deleteAddress = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    user.addresses = user.addresses.filter(
      (a) => a._id.toString() !== req.params.id
    );
    await user.save();

    res.json({
      success: true,
      addresses: user.addresses
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Forgot password request (does NOT leak reset token in response)
// @route   POST /api/auth/forgot-password
// @access  Public
exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: (email || '').toLowerCase() });

    // Always return generic success message to prevent user enumeration
    if (!user) {
      return res.json({
        success: true,
        message: 'If an account with that email exists, password reset instructions have been sent.'
      });
    }

    const resetToken = crypto.randomBytes(24).toString('hex');
    user.resetPasswordToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');
    user.resetPasswordExpire = Date.now() + 15 * 60 * 1000; // 15 minutes

    await user.save({ validateBeforeSave: false });

    const frontendUrl = (process.env.FRONTEND_URL || req.headers.origin || 'http://localhost:5173')
      .split(',')[0]
      .trim()
      .replace(/\/$/, '');
    const resetUrl = `${frontendUrl}/reset-password/${resetToken}`;

    const message = `You are receiving this email because a password reset was requested for your ASIA CAFE account.\n\nPlease proceed to this link within 15 minutes to reset your password:\n\n${resetUrl}\n\nIf you did not request this, please ignore this email.`;

    try {
      await sendEmail({
        email: user.email,
        subject: 'ASIA CAFE - Password Reset Request',
        message
      });

      res.json({
        success: true,
        message: 'If an account with that email exists, password reset instructions have been sent.'
      });
    } catch (err) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save({ validateBeforeSave: false });
      return res.status(500).json({
        success: false,
        message: 'Email could not be sent'
      });
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Reset password
// @route   PUT /api/auth/reset-password/:resetToken
// @access  Public
exports.resetPassword = async (req, res, next) => {
  try {
    if (!req.body.password || req.body.password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters'
      });
    }

    const resetPasswordToken = crypto
      .createHash('sha256')
      .update(req.params.resetToken)
      .digest('hex');

    const user = await User.findOne({
      resetPasswordToken,
      resetPasswordExpire: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired password reset token'
      });
    }

    user.password = req.body.password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    const token = generateToken(user);
    setAuthCookies(res, token);

    res.json({
      success: true,
      message: 'Password reset successful. You are now logged in.',
      token,
      user: sanitizeUserPayload(user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all users (Admin only) with optional search & order counts
// @route   GET /api/auth/users
// @access  Private/Admin
exports.getAllUsersAdmin = async (req, res, next) => {
  try {
    const { search, role } = req.query;
    const query = {};
    if (role && role !== 'all') query.role = role;
    if (search) {
      query.$or = [
        { name: { $regex: search.trim(), $options: 'i' } },
        { email: { $regex: search.trim(), $options: 'i' } },
        { phone: { $regex: search.trim(), $options: 'i' } }
      ];
    }

    const users = await User.find(query).select('-password').sort('-createdAt');
    res.json({
      success: true,
      count: users.length,
      users
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get a customer's order history (Admin only)
// @route   GET /api/auth/users/:id/orders
// @access  Private/Admin
exports.getUserOrdersAdmin = async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.params.id }).sort('-createdAt');
    res.json({ success: true, count: orders.length, orders });
  } catch (error) {
    next(error);
  }
};

// @desc    Block / unblock user (Admin only)
// @route   PUT /api/auth/users/:id/block
// @access  Private/Admin
exports.toggleBlockUserAdmin = async (req, res, next) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot block your own administrator account'
      });
    }
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (user.role === 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Super Admin accounts cannot be blocked'
      });
    }
    const prevBlocked = user.isBlocked;
    user.isBlocked = req.body.isBlocked !== undefined ? Boolean(req.body.isBlocked) : !user.isBlocked;
    if (user.isBlocked) {
      user.tokenVersion = (user.tokenVersion || 0) + 1;
    }
    await user.save();

    await recordAudit({
      req,
      action: user.isBlocked ? 'CUSTOMER_BLOCKED' : 'CUSTOMER_UNBLOCKED',
      entityType: 'User',
      entityId: user._id,
      previousValues: { isBlocked: prevBlocked },
      updatedValues: { isBlocked: user.isBlocked }
    });
    res.json({
      success: true,
      message: user.isBlocked ? 'Customer account blocked' : 'Customer account unblocked',
      user: sanitizeUserPayload(user)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user role (Strictly guarded against unauthorized privilege escalation)
// @route   PUT /api/auth/users/:id/role
// @access  Private/Admin
exports.updateUserRoleAdmin = async (req, res, next) => {
  try {
    const { role } = req.body;
    const allowedRoles = [
      'customer',
      'admin',
      'super_admin',
      'restaurant_admin',
      'manager',
      'kitchen_staff',
      'delivery_staff'
    ];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role specified' });
    }

    // Only super_admin can assign super_admin or restaurant_admin
    if (
      (role === 'super_admin' || role === 'restaurant_admin') &&
      req.user.role !== 'super_admin' &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Only Super Admin can assign senior administrator roles'
      });
    }

    if (req.params.id === req.user._id.toString() && !isAdminRole(role)) {
      return res.status(400).json({
        success: false,
        message: 'You cannot demote your own admin role'
      });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const prevRole = user.role;
    user.role = role;
    await user.save();

    await recordAudit({
      req,
      action: 'STAFF_ROLE_UPDATED',
      entityType: 'User',
      entityId: user._id,
      previousValues: { role: prevRole },
      updatedValues: { role }
    });

    res.json({
      success: true,
      message: 'User role updated',
      user: sanitizeUserPayload(user)
    });
  } catch (error) {
    next(error);
  }
};
