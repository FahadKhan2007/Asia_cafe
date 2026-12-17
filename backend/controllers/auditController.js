const AuditLog = require('../models/AuditLog');

// @desc    Get immutable audit logs (filtered by entityType, action, tenant)
// @route   GET /api/audit-logs
// @access  Private/Admin (audit:read)
exports.getAuditLogs = async (req, res, next) => {
  try {
    const { entityType, action, limit = 100, page = 1 } = req.query;
    const query = {};
    if (req.tenantId && req.user.role !== 'super_admin') {
      query.tenantId = req.tenantId;
    }
    if (entityType && entityType !== 'all') query.entityType = entityType;
    if (action && action !== 'all') query.action = { $regex: action, $options: 'i' };

    const limitNum = Math.min(200, Math.max(1, Number(limit) || 100));
    const pageNum = Math.max(1, Number(page) || 1);
    const total = await AuditLog.countDocuments(query);

    const logs = await AuditLog.find(query)
      .sort('-createdAt')
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum);

    res.json({
      success: true,
      count: logs.length,
      total,
      page: pageNum,
      logs
    });
  } catch (error) {
    next(error);
  }
};
