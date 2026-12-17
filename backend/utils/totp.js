const crypto = require('crypto');

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const base32Encode = (buffer) => {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
};

const base32Decode = (base32Str) => {
  const clean = String(base32Str || '')
    .toUpperCase()
    .replace(/=+$/, '')
    .replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
};

const generateBase32Secret = (byteLength = 20) => {
  return base32Encode(crypto.randomBytes(byteLength));
};

const hotpCode = (secret, counter) => {
  const key = base32Decode(secret);
  const msg = Buffer.alloc(8);
  let c = BigInt(counter);
  for (let i = 7; i >= 0; i--) {
    msg[i] = Number(c & 0xffn);
    c >>= 8n;
  }
  const hmac = crypto.createHmac('sha1', key).update(msg).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1000000).padStart(6, '0');
};

const generateTotpCode = (secret, timestampMs = Date.now(), stepSeconds = 30) => {
  const counter = Math.floor(timestampMs / 1000 / stepSeconds);
  return hotpCode(secret, counter);
};

const safeEquals = (a, b) => {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const verifyTotpToken = (secret, token, window = 1, stepSeconds = 30) => {
  const normalized = String(token || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalized) || !secret) return false;
  const currentCounter = Math.floor(Date.now() / 1000 / stepSeconds);
  for (let delta = -window; delta <= window; delta++) {
    const candidate = hotpCode(secret, currentCounter + delta);
    if (safeEquals(candidate, normalized)) {
      return true;
    }
  }
  return false;
};

const generateOtpAuthUri = ({ secret, email, issuer = 'ASIA CAFE' }) => {
  const label = encodeURIComponent(`${issuer}:${email}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&digits=6&period=30`;
};

const hashRecoveryCode = (code) => {
  return crypto.createHash('sha256').update(String(code).trim().toUpperCase()).digest('hex');
};

const generateRecoveryCodes = (count = 8) => {
  const plainCodes = [];
  const hashedRecords = [];
  for (let i = 0; i < count; i++) {
    const raw = crypto.randomBytes(4).toString('hex').toUpperCase();
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
    plainCodes.push(formatted);
    hashedRecords.push({ codeHash: hashRecoveryCode(formatted), used: false });
  }
  return { plainCodes, hashedRecords };
};

module.exports = {
  generateBase32Secret,
  generateTotpCode,
  verifyTotpToken,
  generateOtpAuthUri,
  hashRecoveryCode,
  generateRecoveryCodes,
  safeEquals
};
