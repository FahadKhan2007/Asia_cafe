const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Refund = require('../models/Refund');
const Setting = require('../models/Setting');
const User = require('../models/User');
const LoyaltyTransaction = require('../models/LoyaltyTransaction');
const {
  getProviderConfig,
  listProviderConfigs,
  buildGatewayInitiation,
  verifyWebhookSignature,
  parseWebhookPayload,
  canTransitionPayment
} = require('../services/paymentService');
const { recordAudit } = require('../services/auditService');
const { hasPermission } = require('../middleware/authMiddleware');
const { scopeByTenant } = require('../middleware/tenantMiddleware');

// @desc    Get payment gateway status (honest configuration readiness)
// @route   GET /api/payments/config
// @access  Public
exports.getPaymentConfig = async (req, res, next) => {
  try {
    const setting = await Setting.findOne(scopeByTenant(req));
    const providers = listProviderConfigs();
    const activeProvider = setting?.activePaymentProvider || 'none';
    const anyConfigured = providers.some((p) => p.configured);

    res.json({
      success: true,
      enableOnlinePayment: Boolean(setting?.enableOnlinePayment && anyConfigured),
      activeProvider,
      anyConfigured,
      providers
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Initiate or retry online payment session (idempotent)
// @route   POST /api/payments/initiate
// @access  Public / Optional Auth
exports.initiatePayment = async (req, res, next) => {
  try {
    const { orderId, provider = 'safepay', returnUrl } = req.body;
    const idempotencyKey = req.headers['idempotency-key'] || req.body.idempotencyKey || '';

    if (idempotencyKey) {
      const existingByKey = await Payment.findOne({ idempotencyKey });
      if (existingByKey) {
        const order = await Order.findById(existingByKey.order);
        return res.json({
          success: true,
          idempotentReplay: true,
          configured: true,
          payment: existingByKey,
          orderStatus: order?.orderStatus,
          paymentStatus: order?.paymentStatus
        });
      }
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (order.isPaid || order.paymentStatus === 'Paid') {
      return res.status(409).json({
        success: false,
        message: 'Duplicate payment blocked: this order has already been paid.'
      });
    }

    const cfg = getProviderConfig(provider);
    if (!cfg.configured) {
      return res.status(503).json({
        success: false,
        configured: false,
        message: `Online payment provider (${provider}) credentials are not configured on the server. Cash on Delivery remains available.`
      });
    }

    const merchantRef = `${order.orderNumber}-${Date.now().toString().slice(-6)}`;
    const amountPaisa = order.minorUnitSnapshot?.totalPaisa || Math.round(order.totalPrice * 100);
    const backendUrl = process.env.BACKEND_URL || `${req.protocol}://${req.get('host')}`;
    const frontendUrl = (process.env.FRONTEND_URL || req.headers.origin || 'http://localhost:5173')
      .split(',')[0]
      .trim()
      .replace(/\/$/, '');

    const initiation = buildGatewayInitiation({
      provider,
      order,
      merchantRef,
      returnUrl: returnUrl || `${frontendUrl}/order-confirmation/${order.orderNumber}`,
      webhookUrl: `${backendUrl}/api/payments/webhook/${provider}`
    });

    const payment = await Payment.create({
      tenantId: order.tenantId || req.tenantId || null,
      order: order._id,
      user: order.user || null,
      provider,
      merchantRef,
      idempotencyKey: idempotencyKey || undefined,
      amountPaisa,
      currency: order.currencyCode || 'PKR',
      status: 'Processing',
      attempts: [{ status: 'Processing', merchantRef, message: `Session initiated via ${provider}` }],
      gatewayResponse: { initiatedAt: new Date().toISOString() }
    });

    order.paymentId = payment._id;
    order.paymentProvider = provider;
    order.paymentStatus = 'Processing';
    await order.save();

    res.json({
      success: true,
      configured: true,
      paymentId: payment._id,
      merchantRef,
      initiation
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Retry a failed/cancelled payment for an unpaid order
// @route   POST /api/payments/:id/retry
// @access  Public / Optional Auth
exports.retryPayment = async (req, res, next) => {
  try {
    const prev = await Payment.findById(req.params.id);
    if (!prev) return res.status(404).json({ success: false, message: 'Payment not found' });

    if (!['Failed', 'Cancelled', 'failed', 'Pending', 'pending', 'initiated'].includes(prev.status)) {
      return res.status(400).json({
        success: false,
        message: `Payment in status "${prev.status}" cannot be retried`
      });
    }

    req.body.orderId = prev.order;
    req.body.provider = req.body.provider || prev.provider;
    return exports.initiatePayment(req, res, next);
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel a pending/processing payment session
// @route   POST /api/payments/:id/cancel
// @access  Private / Optional owner
exports.cancelPayment = async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment) return res.status(404).json({ success: false, message: 'Payment not found' });

    if (!canTransitionPayment(payment.status, 'Cancelled')) {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel payment in status "${payment.status}"`
      });
    }

    payment.status = 'Cancelled';
    payment.attempts.push({ status: 'Cancelled', merchantRef: payment.merchantRef, message: req.body.reason || 'Payment cancelled' });
    await payment.save();

    await Order.findByIdAndUpdate(payment.order, { paymentStatus: 'Cancelled' });
    res.json({ success: true, payment });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify real payment status for an order from backend (never trust frontend redirect alone)
// @route   GET /api/payments/order/:orderId/status
// @access  Public (order owner or guest with trackingToken)
exports.verifyOrderPaymentStatus = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.orderId).select(
      'orderNumber paymentMethod paymentProvider paymentStatus isPaid paidAt totalPrice'
    );
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    const latestPayment = await Payment.findOne({ order: order._id }).sort('-createdAt').select('status provider merchantRef transactionRef paidAt amountPaisa currency');

    res.json({
      success: true,
      orderNumber: order.orderNumber,
      paymentStatus: order.paymentStatus,
      isPaid: order.isPaid,
      paidAt: order.paidAt,
      payment: latestPayment
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Payment webhook receiver with rawBody HMAC signature, amount, currency & duplicate protection
// @route   POST /api/payments/webhook/:provider
// @access  Public (Authenticated by Gateway Signature)
exports.handleWebhook = async (req, res, next) => {
  try {
    const { provider } = req.params;
    const signatureHeader =
      req.headers['x-sfpy-signature'] ||
      req.headers['x-signature'] ||
      req.headers['x-webhook-signature'];

    const isValidSig = verifyWebhookSignature({
      provider,
      rawBody: req.rawBody,
      signatureHeader,
      payload: req.body
    });

    if (!isValidSig) {
      await recordAudit({
        req,
        action: 'PAYMENT_WEBHOOK_INVALID_SIGNATURE',
        entityType: 'Payment',
        updatedValues: { provider }
      });
      return res.status(401).json({
        success: false,
        message: 'Invalid webhook signature'
      });
    }

    // Optional replay timestamp tolerance check (300s max age, 60s max clock skew)
    const rawTs = req.headers['x-webhook-timestamp'] || req.body?.timestamp;
    if (rawTs !== undefined && rawTs !== null && String(rawTs).trim() !== '') {
      const tsMs = /^\d{10}$/.test(String(rawTs))
        ? Number(rawTs) * 1000
        : /^\d{13}$/.test(String(rawTs))
        ? Number(rawTs)
        : new Date(rawTs).getTime();
      const nowMs = Date.now();
      if (!Number.isFinite(tsMs) || nowMs - tsMs > 300 * 1000 || tsMs - nowMs > 60 * 1000) {
        await recordAudit({
          req,
          action: 'PAYMENT_WEBHOOK_REPLAY_REJECTED',
          entityType: 'Payment',
          updatedValues: { provider, timestamp: rawTs }
        });
        return res.status(401).json({
          success: false,
          message: 'Webhook timestamp outside replay tolerance window'
        });
      }
    }

    const parsed = parseWebhookPayload(provider, req.body);
    if (!parsed || !parsed.merchantRef) {
      return res.status(400).json({ success: false, message: 'Invalid webhook payload: missing merchant reference' });
    }

    const payment = await Payment.findOne({ merchantRef: parsed.merchantRef });
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found' });
    }

    // Idempotent duplicate webhook guard
    if (payment.processedWebhookIds.includes(String(parsed.eventId))) {
      return res.json({ success: true, duplicate: true, message: 'Webhook already processed', status: payment.status });
    }

    const order = await Order.findById(payment.order);

    // Verify currency & paid amount against expected order snapshot when marking paid
    if (parsed.isSuccess) {
      if (parsed.reportedCurrency && parsed.reportedCurrency !== (payment.currency || 'PKR')) {
        payment.status = 'Failed';
        payment.attempts.push({
          status: 'Failed',
          merchantRef: parsed.merchantRef,
          message: `Currency mismatch: expected ${payment.currency}, received ${parsed.reportedCurrency}`
        });
        await payment.save();
        if (order) {
          order.paymentStatus = 'Failed';
          await order.save();
        }
        return res.status(400).json({ success: false, message: 'Payment currency mismatch detected' });
      }

      if (parsed.reportedAmountPaisa !== null && parsed.reportedAmountPaisa !== payment.amountPaisa) {
        payment.status = 'Failed';
        payment.attempts.push({
          status: 'Failed',
          merchantRef: parsed.merchantRef,
          message: `Amount mismatch: expected ${payment.amountPaisa}, received ${parsed.reportedAmountPaisa}`
        });
        await payment.save();
        if (order) {
          order.paymentStatus = 'Failed';
          await order.save();
        }
        return res.status(400).json({ success: false, message: 'Payment amount mismatch detected' });
      }
    }

    payment.processedWebhookIds.push(String(parsed.eventId));
    payment.gatewayResponse = req.body;

    if (parsed.isSuccess) {
      if (canTransitionPayment(payment.status, 'Paid') && payment.status !== 'Paid') {
        payment.status = 'Paid';
        payment.transactionRef = parsed.transactionRef;
        payment.paidAt = new Date();
        payment.attempts.push({
          status: 'Paid',
          merchantRef: parsed.merchantRef,
          message: `Verified via ${provider} webhook (${parsed.transactionRef})`
        });
      }
      if (order && !order.isPaid) {
        order.isPaid = true;
        order.paidAt = new Date();
        order.paymentStatus = 'Paid';
        order.paymentResult = {
          id: payment.transactionRef,
          status: 'PAID',
          update_time: new Date().toISOString(),
          email_address: order.customerInfo?.email
        };
        await order.save();
      }
    } else {
      if (canTransitionPayment(payment.status, 'Failed')) {
        payment.status = 'Failed';
        payment.attempts.push({
          status: 'Failed',
          merchantRef: parsed.merchantRef,
          message: `Gateway failure status: ${parsed.rawStatus}`
        });
        if (order && !order.isPaid) {
          order.paymentStatus = 'Failed';
          await order.save();
        }
      }
    }

    await payment.save();
    res.json({ success: true, status: payment.status });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin view all payment transactions
// @route   GET /api/payments
// @access  Private/Admin (payments:read)
exports.getAllPaymentsAdmin = async (req, res, next) => {
  try {
    const payments = await Payment.find(scopeByTenant(req))
      .populate('order', 'orderNumber totalPrice orderStatus paymentStatus')
      .populate('user', 'name email')
      .sort('-createdAt')
      .limit(200);
    res.json({ success: true, count: payments.length, payments });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin view refund history
// @route   GET /api/payments/refunds
// @access  Private/Admin (payments:read)
exports.getRefundsAdmin = async (req, res, next) => {
  try {
    const refunds = await Refund.find(scopeByTenant(req))
      .populate('order', 'orderNumber totalPrice')
      .populate('refundedBy', 'name email')
      .sort('-refundedAt')
      .limit(200);
    res.json({ success: true, count: refunds.length, refunds });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin record full or partial refund with Refund ledger + AuditLog
// @route   POST /api/payments/:id/refund
// @access  Private/Admin (payments:refund)
exports.refundPaymentAdmin = async (req, res, next) => {
  try {
    if (!hasPermission(req.user, 'payments:refund')) {
      return res.status(403).json({ success: false, message: 'Refund permission required' });
    }
    const payment = await Payment.findOne(scopeByTenant(req, { _id: req.params.id }));
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found' });
    }
    if (!['Paid', 'paid', 'Partially Refunded', 'partially_refunded'].includes(payment.status)) {
      return res.status(400).json({ success: false, message: 'Only paid or partially refunded transactions can be refunded' });
    }

    const remainingPaisa = payment.amountPaisa - (payment.refundedAmountPaisa || 0);
    if (remainingPaisa <= 0) {
      return res.status(400).json({ success: false, message: 'This payment has already been fully refunded' });
    }

    const requestedPaisa = req.body.amountPaisa
      ? Math.round(Number(req.body.amountPaisa))
      : req.body.amountPKR
      ? Math.round(Number(req.body.amountPKR) * 100)
      : remainingPaisa;

    if (requestedPaisa <= 0 || requestedPaisa > remainingPaisa) {
      return res.status(400).json({
        success: false,
        message: `Refund amount must be between 1 and ${remainingPaisa} paisas`
      });
    }

    const reason = req.body.reason || 'Refund issued by administrator';
    const nextRefundedTotal = (payment.refundedAmountPaisa || 0) + requestedPaisa;
    const isFullRefund = nextRefundedTotal >= payment.amountPaisa;
    const nextPaymentStatus = isFullRefund ? 'Refunded' : 'Partially Refunded';
    const prevPaymentStatus = payment.status;

    payment.refundedAmountPaisa = nextRefundedTotal;
    payment.status = nextPaymentStatus;
    payment.refundReason = reason;
    payment.refundedAt = new Date();
    payment.attempts.push({
      status: nextPaymentStatus,
      merchantRef: payment.merchantRef,
      message: `Refunded ${requestedPaisa} paisa (${reason})`
    });
    await payment.save();

    const refundRecord = await Refund.create({
      tenantId: payment.tenantId || req.tenantId || null,
      order: payment.order,
      payment: payment._id,
      amountPaisa: requestedPaisa,
      currency: payment.currency || 'PKR',
      reason,
      status: 'Processed',
      gatewayRefundRef: `RF-${Date.now().toString().slice(-8)}`,
      refundedBy: req.user._id
    });

    const order = await Order.findById(payment.order);
    if (order) {
      order.paymentStatus = nextPaymentStatus;
      order.refundedPaisa = nextRefundedTotal;

      // Claw back earned loyalty points if full refund issued
      if (isFullRefund && order.user && order.loyaltyPointsEarned > 0 && !order.loyaltyPointsReversed) {
        const customer = await User.findById(order.user);
        if (customer) {
          customer.loyaltyPoints = Math.max(0, (customer.loyaltyPoints || 0) - order.loyaltyPointsEarned);
          await customer.save();
          order.loyaltyPointsReversed = true;
          await LoyaltyTransaction.create({
            tenantId: order.tenantId || null,
            user: customer._id,
            order: order._id,
            type: 'adjust',
            points: -order.loyaltyPointsEarned,
            balanceAfter: customer.loyaltyPoints,
            description: `Loyalty reversal for refunded Order #${order.orderNumber}`
          });
        }
      }
      await order.save();
    }

    await recordAudit({
      req,
      action: isFullRefund ? 'PAYMENT_REFUNDED' : 'PAYMENT_PARTIAL_REFUNDED',
      entityType: 'Payment',
      entityId: payment._id,
      previousValues: { status: prevPaymentStatus },
      updatedValues: { status: nextPaymentStatus, refundedAmountPaisa: nextRefundedTotal, reason }
    });

    res.json({ success: true, payment, refund: refundRecord });
  } catch (error) {
    next(error);
  }
};
