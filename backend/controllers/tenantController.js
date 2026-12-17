const Tenant = require('../models/Tenant');
const Setting = require('../models/Setting');
const { recordAudit } = require('../services/auditService');

exports.getTenants = async (req, res, next) => {
  try {
    const tenants = await Tenant.find().sort('-createdAt');
    res.json({ success: true, count: tenants.length, tenants });
  } catch (error) {
    next(error);
  }
};

exports.createTenant = async (req, res, next) => {
  try {
    const {
      name,
      slug,
      tagline,
      logo,
      domain,
      branding,
      currency = 'Rs.',
      currencyCode = 'PKR',
      taxPercentage = 15
    } = req.body;

    if (!name || !slug) {
      return res.status(400).json({ success: false, message: 'Tenant name and unique slug required' });
    }

    const exists = await Tenant.findOne({ slug: slug.toLowerCase().trim() });
    if (exists) {
      return res.status(400).json({ success: false, message: 'A tenant with this slug already exists' });
    }

    const tenant = await Tenant.create({
      name,
      slug: slug.toLowerCase().trim(),
      tagline,
      logo,
      domain,
      branding,
      currency,
      currencyCode,
      taxPercentage,
      owner: req.user._id
    });

    // Initialize isolated store settings for this tenant
    await Setting.create({
      tenantId: tenant._id,
      restaurantName: tenant.name,
      tagline: tenant.tagline,
      currency: tenant.currency,
      currencyCode: tenant.currencyCode,
      taxPercentage: tenant.taxPercentage
    });

    await recordAudit({
      req,
      action: 'TENANT_CREATED',
      entityType: 'Tenant',
      entityId: tenant._id,
      updatedValues: { name: tenant.name, slug: tenant.slug }
    });

    res.status(201).json({ success: true, tenant });
  } catch (error) {
    next(error);
  }
};

exports.updateTenant = async (req, res, next) => {
  try {
    const tenant = await Tenant.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    if (!tenant) return res.status(404).json({ success: false, message: 'Tenant not found' });

    await recordAudit({
      req,
      action: 'TENANT_UPDATED',
      entityType: 'Tenant',
      entityId: tenant._id,
      updatedValues: req.body
    });

    res.json({ success: true, tenant });
  } catch (error) {
    next(error);
  }
};
