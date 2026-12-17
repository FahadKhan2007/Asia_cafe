const SENSITIVE_KEYS = new Set([
  'password',
  'token',
  'secret',
  'jwtexpire',
  'jwt_secret',
  'twofactorsecret',
  'otphash',
  'emailotphash',
  'phoneotphash',
  'apikey',
  'apisecret',
  'authorization',
  'cookie',
  'cvv',
  'cardnumber'
]);

const redactValue = (val) => {
  if (!val || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map(redactValue);
  const out = {};
  for (const [k, v] of Object.entries(val)) {
    if (SENSITIVE_KEYS.has(String(k).toLowerCase())) {
      out[k] = '[REDACTED]';
    } else if (v && typeof v === 'object') {
      out[k] = redactValue(v);
    } else {
      out[k] = v;
    }
  }
  return out;
};

const emitLog = (level, message, meta = {}) => {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    service: 'asia-cafe-api',
    message,
    ...redactValue(meta)
  };
  if (process.env.NODE_ENV !== 'test') {
    const line = JSON.stringify(entry);
    if (level === 'error') console.error(line);
    else console.log(line);
  }
  return entry;
};

module.exports = {
  info: (msg, meta) => emitLog('info', msg, meta),
  warn: (msg, meta) => emitLog('warn', msg, meta),
  error: (msg, meta) => emitLog('error', msg, meta),
  redactValue
};
