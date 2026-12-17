const jwt = require('jsonwebtoken');
const User = require('../models/User');

const ADMIN_ROLES = ['admin', 'super_admin', 'restaurant_admin', 'manager'];
const STAFF_ROLES = [...ADMIN_ROLES, 'waiter', 'kitchen_staff', 'delivery_staff'];

// Granular Resource Permissions Matrix
const ROLE_PERMISSIONS = {
  super_admin: ['*'],
  admin: ['*'], // legacy super_admin alias
  restaurant_admin: [
    'products:read',
    'products:write',
    'categories:read',
    'categories:write',
    'orders:read',
    'orders:write',
    'orders:status',
    'customers:read',
    'customers:moderate',
    'payments:read',
    'payments:refund',
    'inventory:read',
    'inventory:write',
    'staff:read',
    'staff:write',
    'reservations:read',
    'reservations:write',
    'reports:read',
    'settings:write',
    'audit:read',
    'pos:access'
  ],
  manager: [
    'products:read',
    'products:write',
    'categories:read',
    'categories:write',
    'orders:read',
    'orders:write',
    'orders:status',
    'customers:read',
    'customers:moderate',
    'payments:read',
    'inventory:read',
    'inventory:write',
    'staff:read',
    'reservations:read',
    'reservations:write',
    'reports:read',
    'pos:access'
  ],
  waiter: ['orders:read', 'orders:write', 'orders:status', 'pos:access'],
  kitchen_staff: ['orders:read', 'orders:status', 'inventory:read'],
  delivery_staff: ['orders:read', 'orders:status'],
  customer: []
};

const isAdminRole = (role) => ADMIN_ROLES.includes(role);
const isStaffRole = (role) => STAFF_ROLES.includes(role);

const hasPermission = (user, permission) => {
  if (!user) return false;
  const rolePerms = ROLE_PERMISSIONS[user.role] || [];
  if (rolePerms.includes('*')) return true;
  if (rolePerms.includes(permission)) return true;
  if (Array.isArray(user.permissions) && user.permissions.includes(permission)) return true;
  const [resource] = String(permission).split(':');
  if (rolePerms.includes(`${resource}:*`) || user.permissions?.includes(`${resource}:*`)) return true;
  return false;
};

const getJwtSecret = () => {
  if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable must be configured in production');
  }
  return process.env.JWT_SECRET || 'asiacafe_dev_jwt_secret_change_in_prod_2026';
};

const extractToken = (req) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    return req.headers.authorization.split(' ')[1];
  }
  if (req.cookies && req.cookies.asia_cafe_token) {
    return req.cookies.asia_cafe_token;
  }
  return null;
};

const validateDecodedTokenAgainstUser = (decoded, user) => {
  if (!user || user.isBlocked) return false;
  // Session revocation check via tokenVersion
  if (decoded.tv !== undefined && Number(decoded.tv) !== Number(user.tokenVersion || 0)) {
    return false;
  }
  // Per-device session check when session ID is embedded in JWT
  if (decoded.sid && Array.isArray(user.activeSessions)) {
    const active = user.activeSessions.some((s) => s.sessionId === decoded.sid);
    if (!active) return false;
  }
  if (user.passwordChangedAt && decoded.iat) {
    const changedSec = Math.floor(new Date(user.passwordChangedAt).getTime() / 1000);
    if (changedSec > decoded.iat + 1) {
      return false;
    }
  }
  return true;
};

const protect = async (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized to access this route, token missing'
    });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'The user belonging to this token no longer exists'
      });
    }
    if (user.isBlocked) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended. Please contact restaurant support.'
      });
    }
    if (!validateDecodedTokenAgainstUser(decoded, user)) {
      return res.status(401).json({
        success: false,
        message: 'Session has been revoked. Please sign in again.'
      });
    }
    if (user.tenantId) {
      if (req.tenantId && user.tenantId.toString() !== req.tenantId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Tenant isolation violation: cross-restaurant access denied.'
        });
      }
      req.tenantId = user.tenantId;
    }
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token'
    });
  }
};

const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: 'You do not have permission to access this resource'
    });
  }
  next();
};

const requirePermission = (...permissions) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }
  const ok = permissions.some((p) => hasPermission(req.user, p));
  if (!ok) {
    return res.status(403).json({
      success: false,
      message: `Missing required permission: ${permissions.join(' or ')}`
    });
  }
  next();
};

const adminOnly = (req, res, next) => {
  if (req.user && isAdminRole(req.user.role)) {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: 'Admin access required for this resource'
  });
};

const kitchenOnly = (req, res, next) => {
  if (req.user && (isAdminRole(req.user.role) || req.user.role === 'kitchen_staff')) {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: 'Kitchen staff authorization required'
  });
};

const deliveryOnly = (req, res, next) => {
  if (req.user && (isAdminRole(req.user.role) || req.user.role === 'delivery_staff')) {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: 'Delivery staff authorization required'
  });
};

const optionalAuth = async (req, res, next) => {
  const token = extractToken(req);
  if (token) {
    try {
      const decoded = jwt.verify(token, getJwtSecret());
      const user = await User.findById(decoded.id).select('-password');
      if (validateDecodedTokenAgainstUser(decoded, user)) {
        if (user.tenantId) {
          if (req.tenantId && user.tenantId.toString() !== req.tenantId.toString()) {
            return res.status(403).json({
              success: false,
              message: 'Tenant isolation violation: cross-restaurant access denied.'
            });
          }
          req.tenantId = user.tenantId;
        }
        req.user = user;
      }
    } catch {
      // Ignore invalid token for optional auth
    }
  }
  next();
};

module.exports = {
  protect,
  authorize,
  requirePermission,
  hasPermission,
  adminOnly,
  kitchenOnly,
  deliveryOnly,
  optionalAuth,
  getJwtSecret,
  isAdminRole,
  isStaffRole,
  ADMIN_ROLES,
  STAFF_ROLES,
  ROLE_PERMISSIONS
};
