const crypto = require('crypto');
const { safeTimingEqual } = require('./helpers');

const getConfig = () => ({
  id: 'jazzcash',
  name: 'JazzCash',
  configured: Boolean(
    process.env.JAZZCASH_MERCHANT_ID &&
      process.env.JAZZCASH_PASSWORD &&
      process.env.JAZZCASH_INTEGRITY_SALT
  ),
  merchantId: process.env.JAZZCASH_MERCHANT_ID,
  password: process.env.JAZZCASH_PASSWORD,
  salt: process.env.JAZZCASH_INTEGRITY_SALT,
  baseUrl:
    process.env.JAZZCASH_ENV === 'production'
      ? 'https://payments.jazzcash.com.pk'
      : 'https://sandbox.jazzcash.com.pk'
});

const buildInitiation = ({ order, merchantRef, returnUrl }) => {
  const cfg = getConfig();
  if (!cfg.configured) return { configured: false, provider: 'jazzcash' };
  const amountPaisa = order.minorUnitSnapshot?.totalPaisa || Math.round(order.totalPrice * 100);
  const expiry = new Date(Date.now() + 3600000).toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
  const txnDateTime = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);

  const fields = {
    pp_Version: '1.1',
    pp_TxnType: 'MWALLET',
    pp_Language: 'EN',
    pp_MerchantID: cfg.merchantId,
    pp_Password: cfg.password,
    pp_TxnRefNo: merchantRef,
    pp_Amount: String(amountPaisa),
    pp_TxnCurrency: 'PKR',
    pp_TxnDateTime: txnDateTime,
    pp_TxnExpiryDateTime: expiry,
    pp_BillReference: order.orderNumber,
    pp_Description: `ASIA CAFE Order ${order.orderNumber}`,
    pp_ReturnURL: returnUrl
  };
  const sortedValues = Object.keys(fields).sort().map((k) => fields[k]).join('&');
  fields.pp_SecureHash = crypto
    .createHmac('sha256', cfg.salt)
    .update(`${cfg.salt}&${sortedValues}`)
    .digest('hex')
    .toUpperCase();

  return {
    configured: true,
    provider: 'jazzcash',
    checkoutEndpoint: `${cfg.baseUrl}/CustomerPortal/transactionmanagement/merchantform/`,
    payload: fields
  };
};

const verifyWebhook = ({ payload }) => {
  const cfg = getConfig();
  if (!cfg.configured || !payload?.pp_SecureHash) return false;
  const copy = { ...payload };
  const receivedHash = String(copy.pp_SecureHash).toUpperCase();
  delete copy.pp_SecureHash;
  const sorted = Object.keys(copy)
    .filter((k) => copy[k] !== '' && copy[k] !== undefined)
    .sort()
    .map((k) => copy[k])
    .join('&');
  const expected = crypto
    .createHmac('sha256', cfg.salt)
    .update(`${cfg.salt}&${sorted}`)
    .digest('hex')
    .toUpperCase();
  return safeTimingEqual(expected, receivedHash);
};

const extractWebhookFields = (payload = {}) => ({
  eventId: payload.pp_RetreivalReferenceNo || payload.pp_TxnRefNo || `jazzcash-${Date.now()}`,
  merchantRef: payload.pp_TxnRefNo,
  transactionRef: payload.pp_RetreivalReferenceNo || payload.pp_TxnRefNo,
  rawStatus: String(payload.pp_ResponseCode || ''),
  isSuccess: ['000', '00'].includes(String(payload.pp_ResponseCode || '')),
  reportedAmountPaisa: payload.pp_Amount !== undefined ? Math.round(Number(payload.pp_Amount)) : null,
  reportedCurrency: payload.pp_TxnCurrency ? String(payload.pp_TxnCurrency).toUpperCase() : 'PKR'
});

module.exports = { getConfig, buildInitiation, verifyWebhook, extractWebhookFields };
