const crypto = require('crypto');
const { safeTimingEqual } = require('./helpers');

const getConfig = () => ({
  id: 'safepay',
  name: 'Safepay Pakistan',
  configured: Boolean(process.env.SAFEPAY_API_KEY && process.env.SAFEPAY_SECRET_KEY),
  apiKey: process.env.SAFEPAY_API_KEY,
  secretKey: process.env.SAFEPAY_SECRET_KEY,
  webhookSecret: process.env.SAFEPAY_WEBHOOK_SECRET || process.env.SAFEPAY_SECRET_KEY,
  baseUrl:
    process.env.SAFEPAY_ENV === 'production'
      ? 'https://api.getsafepay.com'
      : 'https://sandbox.api.getsafepay.com'
});

const buildInitiation = ({ order, merchantRef, returnUrl, webhookUrl }) => {
  const cfg = getConfig();
  if (!cfg.configured) return { configured: false, provider: 'safepay' };
  const amountPaisa = order.minorUnitSnapshot?.totalPaisa || Math.round(order.totalPrice * 100);
  const signature = crypto
    .createHmac('sha256', cfg.secretKey)
    .update(`${merchantRef}:${amountPaisa}:PKR`)
    .digest('hex');

  return {
    configured: true,
    provider: 'safepay',
    checkoutEndpoint: `${cfg.baseUrl}/order/payments/v3/`,
    payload: {
      merchant_api_key: cfg.apiKey,
      intent: 'CYBERSOURCE',
      mode: 'payment',
      currency: 'PKR',
      amount: amountPaisa,
      order_id: order.orderNumber,
      merchant_ref: merchantRef,
      redirect_url: returnUrl,
      webhook_url: webhookUrl,
      signature
    }
  };
};

const verifyWebhook = ({ rawBody, signatureHeader, payload }) => {
  const cfg = getConfig();
  if (!cfg.configured || !signatureHeader) return false;
  const bodyToSign = typeof rawBody === 'string' && rawBody.length > 0 ? rawBody : JSON.stringify(payload);
  const expected = crypto.createHmac('sha256', cfg.webhookSecret).update(bodyToSign).digest('hex');
  return safeTimingEqual(expected, signatureHeader);
};

const extractWebhookFields = (payload = {}) => ({
  eventId: payload.event_id || payload.tracker || `safepay-${payload.merchant_ref || Date.now()}`,
  merchantRef: payload.merchant_ref,
  transactionRef: payload.tracker || payload.transaction_id || payload.event_id,
  rawStatus: String(payload.state || payload.status || ''),
  isSuccess: ['PAID', 'SUCCESS', 'completed', 'paid'].includes(String(payload.state || payload.status || '')),
  reportedAmountPaisa: payload.amount !== undefined ? Math.round(Number(payload.amount)) : null,
  reportedCurrency: payload.currency ? String(payload.currency).toUpperCase() : 'PKR'
});

module.exports = { getConfig, buildInitiation, verifyWebhook, extractWebhookFields };
