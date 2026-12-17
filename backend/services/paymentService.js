const safepay = require('./payments/safepayAdapter');
const payfast = require('./payments/payfastAdapter');
const jazzcash = require('./payments/jazzcashAdapter');
const easypaisa = require('./payments/easypaisaAdapter');

const ADAPTERS = { safepay, payfast, jazzcash, easypaisa };

const VALID_PAYMENT_TRANSITIONS = {
  Pending: ['Processing', 'Paid', 'Failed', 'Cancelled'],
  initiated: ['Processing', 'Paid', 'Failed', 'Cancelled'],
  pending: ['Processing', 'Paid', 'Failed', 'Cancelled'],
  Processing: ['Paid', 'Failed', 'Cancelled'],
  Failed: ['Processing', 'Cancelled'],
  failed: ['Processing', 'Cancelled'],
  Paid: ['Partially Refunded', 'Refunded'],
  paid: ['Partially Refunded', 'Refunded'],
  'Partially Refunded': ['Partially Refunded', 'Refunded'],
  partially_refunded: ['Partially Refunded', 'Refunded'],
  Refunded: [],
  refunded: [],
  Cancelled: []
};

const canTransitionPayment = (currentStatus, nextStatus) => {
  const allowed = VALID_PAYMENT_TRANSITIONS[currentStatus] || [];
  return allowed.includes(nextStatus);
};

const getProviderConfig = (provider) => {
  const adapter = ADAPTERS[provider];
  return adapter ? adapter.getConfig() : { configured: false };
};

const listProviderConfigs = () =>
  Object.values(ADAPTERS).map((a) => {
    const cfg = a.getConfig();
    return { id: cfg.id, name: cfg.name, configured: cfg.configured };
  });

const buildGatewayInitiation = ({ provider, order, merchantRef, returnUrl, webhookUrl }) => {
  const adapter = ADAPTERS[provider];
  if (!adapter) return { configured: false, provider };
  return adapter.buildInitiation({ order, merchantRef, returnUrl, webhookUrl });
};

const verifyWebhookSignature = ({ provider, rawBody, signatureHeader, payload }) => {
  const adapter = ADAPTERS[provider];
  if (!adapter) return false;
  return adapter.verifyWebhook({ rawBody, signatureHeader, payload });
};

const parseWebhookPayload = (provider, payload) => {
  const adapter = ADAPTERS[provider];
  if (!adapter) return null;
  return adapter.extractWebhookFields(payload);
};

module.exports = {
  ADAPTERS,
  VALID_PAYMENT_TRANSITIONS,
  canTransitionPayment,
  getProviderConfig,
  listProviderConfigs,
  buildGatewayInitiation,
  verifyWebhookSignature,
  parseWebhookPayload
};
