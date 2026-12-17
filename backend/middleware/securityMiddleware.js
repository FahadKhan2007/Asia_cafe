/**
 * Recursively strips MongoDB operator keys ($...) and dotted keys from user input
 * without reassigning req.query (compatible with Express 5 read-only req.query getter).
 */
const sanitizeObject = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      obj[i] = sanitizeObject(obj[i]);
    }
    return obj;
  }

  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete obj[key];
    } else if (typeof obj[key] === 'object' && obj[key] !== null) {
      sanitizeObject(obj[key]);
    }
  }
  return obj;
};

const mongoSanitize = (req, res, next) => {
  if (req.body) sanitizeObject(req.body);
  if (req.params) sanitizeObject(req.params);
  if (req.query) sanitizeObject(req.query);
  next();
};

/**
 * Lightweight double-submit CSRF / Origin check for state-changing requests
 * authenticated via HttpOnly cookies (skipped for pure Bearer header clients & webhooks).
 */
const csrfProtect = (req, res, next) => {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) return next();

  // Webhook endpoints are authenticated by provider HMAC signatures
  if (req.originalUrl.includes('/webhook')) return next();

  // If using cookie auth (no Authorization Bearer header), require matching X-CSRF-Token header
  const usesBearer =
    req.headers.authorization && req.headers.authorization.startsWith('Bearer');
  const cookieToken = req.cookies?.asia_cafe_token;

  if (cookieToken && !usesBearer) {
    const csrfCookie = req.cookies?.asia_cafe_csrf;
    const csrfHeader = req.headers['x-csrf-token'];
    if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
      return res.status(403).json({
        success: false,
        message: 'CSRF validation failed'
      });
    }
  }

  next();
};

module.exports = { mongoSanitize, csrfProtect, sanitizeObject };
