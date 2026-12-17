const AuditLog = require('../models/AuditLog');

const REDACTED_KEYS = new Set([
  'password',
  'passwordHash',
  'token',
  'resetPasswordToken',
  'twoFactorSecret',
  'twoFactorTempSecret',
  'twoFactorRecoveryCodes',
  'secretKey',
  'webhookSecret',
  'apiKey',
  'securedKey',
  'integritySalt',
  'hashKey',
  'smtpPassword'
]);

const redactSensitive = (value) => {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(redactSensitive);

  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (REDACTED_KEYS.has(k)) {
      out[k] = '[REDACTED]';
    } else if (v && typeof v === 'object' && !(v instanceof Date)) {
      out[k] = redactSensitive(v);
    } else {
      out[k] = v;
    }
  }
  return out;
};

const recordAudit = async ({
  req = null,
  actor = null,
  tenantId = null,
  action,
  entityType,
  entityId = '',
  previousValues = null,
  updatedValues = null
}) => {
  try {
    const actorUser = actor || req?.user || null;
    const resolvedTenant = tenantId || req?.tenantId || actorUser?.tenantId || null;
    const rawIp = req?.ip || req?.headers?.['x-forwarded-for'] || '';
    const ipAddress = Array.isArray(rawIp) ? rawIp[0] : String(rawIp).split(',')[0].trim();

    await AuditLog.create({
      tenantId: resolvedTenant,
      actor: actorUser?._id || null,
      actorName: actorUser?.name || 'System',
      actorRole: actorUser?.role || 'system',
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      previousValues: previousValues ? redactSensitive(previousValues) : null,
      updatedValues: updatedValues ? redactSensitive(updatedValues) : null,
      ipAddress,
      userAgent: String(req?.headers?.['user-agent'] || '').slice(0, 200)
    });
  } catch (err) {
    console.error('AuditLog write notice:', err.message);
  }
};

module.exports = { recordAudit, redactSensitive };
