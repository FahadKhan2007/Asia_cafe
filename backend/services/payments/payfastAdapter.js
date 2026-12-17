const crypto = require('crypto');
const { safeTimingEqual } = require('./helpers');

const getConfig = () => ({
  id: 'payfast',
  name: 'PayFast Pakistan',
  configured: Boolean(process.env.PAYFAST_MERCHANT_ID && process.env.PAYFAST_SECURED_KEY),
  merchantId: process.env.PAYFAST_MERCHANT_ID,
  securedKey: process.env.PAYFAST_SECURED_KEY,
  baseUrl:
    process.env.PAYFAST_ENV === 'production'
      ? 'https://ipg1.apps.net.pk'
      : 'https://ipguat.apps.net.pk'
});

const buildInitiation = ({ order, merchantRef, returnUrl, webhookUrl }) => {
  const cfg = getConfig();
  if (!cfg.configured) return { configured: false, provider: 'payfast' };
  const amountPKR = Number(order.totalPrice).toFixed(2);
  const signature = crypto
    .createHash('md5')
    .update(`${cfg.merchantId}:${cfg.securedKey}:${merchantRef}:${amountPKR}`)
    .digest('hex');

  return {
    configured: true,
    provider: 'payfast',
    checkoutEndpoint: `${cfg.baseUrl}/Ecommerce/api/Transaction/PostTransaction`,
    payload: {
      MERCHANT_ID: cfg.merchantId,
      BASKET_ID: merchantRef,
      TXNAMT: amountPKR,
      CURRENCY_CODE: 'PKR',
      SUCCESS_URL: returnUrl,
      FAILURE_URL: `${returnUrl}?status=failed`,
      CHECKOUT_URL: webhookUrl,
      SIGNATURE: signature
    }
  };
};

const verifyWebhook = ({ payload }) => {
  const cfg = getConfig();
  if (!cfg.configured || !payload?.validation_hash) return false;
  const expected = crypto
    .createHash('sha256')
    .update(`${payload.basket_id}|${cfg.securedKey}|${cfg.merchantId}|${payload.err_code}`)
    .digest('hex');
  return safeTimingEqual(expected, payload.validation_hash);
};

const extractWebhookFields = (payload = {}) => ({
  eventId: payload.transaction_id || payload.basket_id || `payfast-${Date.now()}`,
  merchantRef: payload.basket_id || payload.merchant_ref,
  transactionRef: payload.transaction_id || payload.basket_id,
  rawStatus: String(payload.err_code || payload.status || ''),
  isSuccess: ['000', '00', 'PAID', 'SUCCESS'].includes(String(payload.err_code || payload.status || '')),
  reportedAmountPaisa:
    payload.transaction_amount !== undefined ? Math.round(Number(payload.transaction_amount) * 100) : null,
  reportedCurrency: payload.currency_code ? String(payload.currency_code).toUpperCase() : 'PKR'
});

module.exports = { getConfig, buildInitiation, verifyWebhook, extractWebhookFields };
