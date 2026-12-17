const crypto = require('crypto');
const { safeTimingEqual } = require('./helpers');

const getConfig = () => ({
  id: 'easypaisa',
  name: 'Easypaisa',
  configured: Boolean(process.env.EASYPAISA_STORE_ID && process.env.EASYPAISA_HASH_KEY),
  storeId: process.env.EASYPAISA_STORE_ID,
  hashKey: process.env.EASYPAISA_HASH_KEY,
  baseUrl:
    process.env.EASYPAISA_ENV === 'production'
      ? 'https://easypay.easypaisa.com.pk'
      : 'https://easypaystg.easypaisa.com.pk'
});

const buildInitiation = ({ order, merchantRef, returnUrl }) => {
  const cfg = getConfig();
  if (!cfg.configured) return { configured: false, provider: 'easypaisa' };
  const amountPKR = Number(order.totalPrice).toFixed(2);
  const rawStr = `amount=${amountPKR}&orderRefNum=${merchantRef}&storeId=${cfg.storeId}`;
  const merchantHashedReq = crypto.createHmac('sha256', cfg.hashKey).update(rawStr).digest('hex');

  return {
    configured: true,
    provider: 'easypaisa',
    checkoutEndpoint: `${cfg.baseUrl}/easypay/Index.jsf`,
    payload: {
      storeId: cfg.storeId,
      amount: amountPKR,
      postBackURL: returnUrl,
      orderRefNum: merchantRef,
      merchantHashedReq
    }
  };
};

const verifyWebhook = ({ rawBody, signatureHeader, payload }) => {
  const cfg = getConfig();
  if (!cfg.configured || !signatureHeader) return false;
  const bodyToSign = typeof rawBody === 'string' && rawBody.length > 0 ? rawBody : JSON.stringify(payload);
  const expected = crypto.createHmac('sha256', cfg.hashKey).update(bodyToSign).digest('hex');
  return safeTimingEqual(expected, signatureHeader);
};

const extractWebhookFields = (payload = {}) => ({
  eventId: payload.transaction_id || payload.orderRefNum || `easypaisa-${Date.now()}`,
  merchantRef: payload.orderRefNum || payload.merchant_ref,
  transactionRef: payload.transaction_id || payload.orderRefNum,
  rawStatus: String(payload.status || payload.responseCode || ''),
  isSuccess: ['PAID', 'SUCCESS', '0000', '00'].includes(String(payload.status || payload.responseCode || '')),
  reportedAmountPaisa: payload.amount !== undefined ? Math.round(Number(payload.amount) * 100) : null,
  reportedCurrency: payload.currency ? String(payload.currency).toUpperCase() : 'PKR'
});

module.exports = { getConfig, buildInitiation, verifyWebhook, extractWebhookFields };
