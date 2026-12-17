const Tenant = require('../models/Tenant');

/**
 * Resolves tenant context cleanly from authenticated user or X-Tenant-Slug / X-Tenant-ID headers.
 * Enforces strict tenant isolation so Restaurant A users can never read/mutate Restaurant B records.
 */
const resolveTenant = async (req, res, next) => {
  try {
    const headerSlug = req.headers['x-tenant-slug'] || req.query.tenant;
    const headerId = req.headers['x-tenant-id'];

    let requestedTenant = null;
    if (headerId && /^[0-9a-fA-F]{24}$/.test(String(headerId))) {
      requestedTenant = await Tenant.findById(headerId);
    } else if (headerSlug) {
      requestedTenant = await Tenant.findOne({ slug: String(headerSlug).toLowerCase().trim() });
    }

    if (requestedTenant && requestedTenant.status === 'suspended' && req.user?.role !== 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'This restaurant tenant is currently suspended.'
      });
    }

    if (req.user && req.user.tenantId) {
      if (requestedTenant && requestedTenant._id.toString() !== req.user.tenantId.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Tenant isolation violation: cross-restaurant access denied.'
        });
      }
      req.tenantId = req.user.tenantId;
    } else if (requestedTenant) {
      req.tenantId = requestedTenant._id;
      req.tenant = requestedTenant;
    } else {
      req.tenantId = null;
    }

    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Helper to apply tenant filter onto Mongoose queries cleanly without breaking legacy null-tenant single-restaurant data.
 */
const scopeByTenant = (req, baseQuery = {}) => {
  if (req?.tenantId) {
    return { ...baseQuery, tenantId: req.tenantId };
  }
  return baseQuery;
};

module.exports = { resolveTenant, scopeByTenant };
