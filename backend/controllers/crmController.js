const User = require('../models/User');
const Order = require('../models/Order');
const GiftCard = require('../models/GiftCard');
const MarketingCampaign = require('../models/MarketingCampaign');
const Notification = require('../models/Notification');
const LoyaltyTransaction = require('../models/LoyaltyTransaction');
const sendEmail = require('../utils/sendEmail');
const { toPaisa, fromPaisa } = require('../utils/money');
const { scopeByTenant } = require('../middleware/tenantMiddleware');
const { recordAudit } = require('../services/auditService');

const classifyCustomerSegment = ({ orderCount, lifetimeValuePKR, lastOrderAt }) => {
  if (lifetimeValuePKR >= 15000 || orderCount >= 6) return 'VIP';
  if (lastOrderAt && (Date.now() - new Date(lastOrderAt).getTime()) / (1000 * 86400) > 30) {
    return 'At-Risk';
  }
  if (orderCount >= 3) return 'Frequent';
  return 'New';
};

// @desc    Customer segmentation + LTV analytics
// @route   GET /api/crm/segments
exports.getCustomerSegments = async (req, res, next) => {
  try {
    const customers = await User.find({ ...scopeByTenant(req), role: 'customer' })
      .select('name email phone loyaltyPoints lifetimeValuePaisa lastOrderAt birthDate communicationPrefs referralCode createdAt')
      .lean();

    const orderAgg = await Order.aggregate([
      { $match: { user: { $ne: null }, orderStatus: { $nin: ['Cancelled', 'Rejected'] } } },
      {
        $group: {
          _id: '$user',
          orderCount: { $sum: 1 },
          totalSpentPKR: { $sum: '$totalPrice' },
          lastOrderDate: { $max: '$createdAt' }
        }
      }
    ]);

    const orderMap = new Map(orderAgg.map((o) => [o._id.toString(), o]));
    const summary = { VIP: 0, Frequent: 0, 'At-Risk': 0, New: 0 };

    const enriched = customers.map((c) => {
      const stats = orderMap.get(c._id.toString());
      const orderCount = stats?.orderCount || 0;
      const lifetimeValuePKR = Math.round(
        stats?.totalSpentPKR || (c.lifetimeValuePaisa ? c.lifetimeValuePaisa / 100 : 0)
      );
      const lastOrderAt = stats?.lastOrderDate || c.lastOrderAt || null;
      const segment = classifyCustomerSegment({ orderCount, lifetimeValuePKR, lastOrderAt });
      summary[segment] += 1;

      return {
        ...c,
        orderCount,
        lifetimeValuePKR,
        lastOrderAt,
        segment
      };
    });

    res.json({ success: true, summary, customers: enriched });
  } catch (error) {
    next(error);
  }
};

// @desc    Detect abandoned carts across logged-in users
// @route   GET /api/crm/abandoned-carts
exports.getAbandonedCarts = async (req, res, next) => {
  try {
    const minMinutes = Math.max(1, Number(req.query.minMinutes) || 30);
    const cutoff = new Date(Date.now() - minMinutes * 60000);

    const users = await User.find({
      ...scopeByTenant(req),
      'savedCart.0': { $exists: true },
      updatedAt: { $lte: cutoff }
    })
      .select('name email phone savedCart communicationPrefs updatedAt')
      .populate('savedCart.product', 'name price image');

    res.json({ success: true, count: users.length, abandonedCarts: users });
  } catch (error) {
    next(error);
  }
};

// @desc    Send abandoned cart reminder respecting opt-out prefs
// @route   POST /api/crm/abandoned-carts/:userId/remind
exports.remindAbandonedCart = async (req, res, next) => {
  try {
    const user = await User.findOne({ _id: req.params.userId, ...scopeByTenant(req) });
    if (!user || !user.savedCart?.length) {
      return res.status(404).json({ success: false, message: 'No active abandoned cart for this customer' });
    }
    if (user.communicationPrefs?.marketingEmails === false) {
      return res.status(400).json({
        success: false,
        message: 'Customer has opted out of marketing reminders'
      });
    }

    await Notification.create({
      tenantId: user.tenantId || null,
      user: user._id,
      roleTarget: 'customer',
      type: 'promo',
      title: 'You left delicious items in your cart!',
      message: `Complete your ASIA CAFE order (${user.savedCart.length} item(s) waiting for you).`,
      link: '/cart'
    });

    const emailResult = await sendEmail({
      email: user.email,
      subject: 'Your ASIA CAFE cart is waiting!',
      message: `Hi ${user.name}, you still have ${user.savedCart.length} item(s) in your cart. Visit /cart to finish ordering.`
    });

    res.json({
      success: true,
      deliveredEmail: Boolean(emailResult?.delivered),
      simulatedEmail: Boolean(emailResult?.simulated)
    });
  } catch (error) {
    next(error);
  }
};

// @desc    List marketing campaigns
// @route   GET /api/crm/campaigns
exports.getCampaigns = async (req, res, next) => {
  try {
    const campaigns = await MarketingCampaign.find(scopeByTenant(req)).sort({ createdAt: -1 }).limit(50);
    res.json({ success: true, campaigns });
  } catch (error) {
    next(error);
  }
};

// @desc    Create & optionally send marketing campaign respecting opt-outs
// @route   POST /api/crm/campaigns
exports.createCampaign = async (req, res, next) => {
  try {
    const { name, type = 'promotional', segment = 'all', channel = 'multi', subject, message, promoCode = '' } = req.body;
    const campaign = await MarketingCampaign.create({
      tenantId: req.tenantId || null,
      name,
      type,
      segment,
      channel,
      subject,
      message,
      promoCode,
      createdBy: req.user._id
    });
    res.status(201).json({ success: true, campaign });
  } catch (error) {
    next(error);
  }
};

// @desc    Dispatch campaign to segment while enforcing user communication preferences
// @route   POST /api/crm/campaigns/:id/send
exports.sendCampaign = async (req, res, next) => {
  try {
    const campaign = await MarketingCampaign.findOne({ _id: req.params.id, ...scopeByTenant(req) });
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Campaign not found' });
    }

    const users = await User.find({ ...scopeByTenant(req), role: 'customer', isBlocked: false }).lean();
    const orderAgg = await Order.aggregate([
      { $match: { user: { $ne: null }, orderStatus: { $nin: ['Cancelled', 'Rejected'] } } },
      { $group: { _id: '$user', orderCount: { $sum: 1 }, totalSpentPKR: { $sum: '$totalPrice' }, lastOrderDate: { $max: '$createdAt' } } }
    ]);
    const orderMap = new Map(orderAgg.map((o) => [o._id.toString(), o]));

    let targetedCount = 0;
    let skippedOptOutCount = 0;
    let inAppCreated = 0;
    let emailsSent = 0;
    let smsDispatched = 0;
    let smsSimulated = 0;

    const currentMonth = new Date().getMonth();
    const smsConfigured = Boolean(process.env.SMS_API_KEY && process.env.SMS_SENDER_ID);

    for (const u of users) {
      if (campaign.type === 'birthday') {
        if (!u.birthDate || new Date(u.birthDate).getMonth() !== currentMonth) continue;
      }

      if (campaign.segment !== 'all') {
        const stats = orderMap.get(u._id.toString());
        const seg = classifyCustomerSegment({
          orderCount: stats?.orderCount || 0,
          lifetimeValuePKR: stats?.totalSpentPKR || (u.lifetimeValuePaisa || 0) / 100,
          lastOrderAt: stats?.lastOrderDate || u.lastOrderAt
        });
        if (seg !== campaign.segment) continue;
      }

      targetedCount += 1;
      const prefs = u.communicationPrefs || { marketingEmails: true, smsPromos: true, pushNotifications: true };

      if (!prefs.marketingEmails && !prefs.smsPromos && !prefs.pushNotifications) {
        skippedOptOutCount += 1;
        continue;
      }

      if ((campaign.channel === 'in_app' || campaign.channel === 'multi') && prefs.pushNotifications !== false) {
        await Notification.create({
          tenantId: u.tenantId || null,
          user: u._id,
          roleTarget: 'customer',
          type: 'promo',
          title: campaign.subject,
          message: campaign.promoCode ? `${campaign.message} Use code: ${campaign.promoCode}` : campaign.message,
          link: '/offers'
        });
        inAppCreated += 1;
      }

      if ((campaign.channel === 'email' || campaign.channel === 'multi') && prefs.marketingEmails !== false) {
        const em = await sendEmail({
          email: u.email,
          subject: campaign.subject,
          message: `${campaign.message}${campaign.promoCode ? `\nPromo Code: ${campaign.promoCode}` : ''}\n\nTo unsubscribe, visit /api/crm/unsubscribe?email=${encodeURIComponent(u.email)}`
        });
        if (em?.delivered) emailsSent += 1;
      }

      if ((campaign.channel === 'sms' || campaign.channel === 'multi') && prefs.smsPromos !== false && u.phone) {
        if (smsConfigured) smsDispatched += 1;
        else smsSimulated += 1;
      }
    }

    campaign.status = 'sent';
    campaign.sentAt = new Date();
    campaign.stats = {
      targetedCount,
      skippedOptOutCount,
      inAppCreated,
      emailsSent,
      smsDispatched,
      smsSimulated
    };
    await campaign.save();

    await recordAudit({
      req,
      action: 'CAMPAIGN_DISPATCHED',
      entityType: 'MarketingCampaign',
      entityId: campaign._id,
      updatedValues: campaign.stats
    });

    res.json({ success: true, campaign });
  } catch (error) {
    next(error);
  }
};

// @desc    Customer updates communication preferences & birthDate
// @route   PUT /api/crm/preferences
exports.updateCommunicationPreferences = async (req, res, next) => {
  try {
    const { marketingEmails, smsPromos, pushNotifications, birthDate } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    user.communicationPrefs = {
      marketingEmails:
        marketingEmails !== undefined ? Boolean(marketingEmails) : user.communicationPrefs?.marketingEmails ?? true,
      smsPromos: smsPromos !== undefined ? Boolean(smsPromos) : user.communicationPrefs?.smsPromos ?? true,
      pushNotifications:
        pushNotifications !== undefined ? Boolean(pushNotifications) : user.communicationPrefs?.pushNotifications ?? true
    };
    if (birthDate) user.birthDate = new Date(birthDate);
    await user.save();

    res.json({ success: true, communicationPrefs: user.communicationPrefs, birthDate: user.birthDate });
  } catch (error) {
    next(error);
  }
};

// @desc    One-click email marketing unsubscribe
// @route   GET /api/crm/unsubscribe
exports.unsubscribeEmail = async (req, res, next) => {
  try {
    const email = String(req.query.email || '').trim().toLowerCase();
    if (!email) return res.status(400).json({ success: false, message: 'Email is required' });
    await User.findOneAndUpdate({ email }, { $set: { 'communicationPrefs.marketingEmails': false } });
    res.json({ success: true, message: `${email} has been unsubscribed from promotional emails.` });
  } catch (error) {
    next(error);
  }
};

// @desc    Issue or purchase a Digital Gift Card
// @route   POST /api/crm/gift-cards
exports.createGiftCard = async (req, res, next) => {
  try {
    const amountPKR = Number(req.body.amount);
    if (!Number.isFinite(amountPKR) || amountPKR < 200 || amountPKR > 100000) {
      return res.status(400).json({ success: false, message: 'Gift card amount must be between Rs. 200 and Rs. 100,000' });
    }
    const paisa = toPaisa(amountPKR);
    const code = GiftCard.generateUniqueCode();
    const card = await GiftCard.create({
      tenantId: req.tenantId || null,
      code,
      initialAmountPaisa: paisa,
      balancePaisa: paisa,
      purchasedBy: req.user._id,
      recipientName: req.body.recipientName || '',
      recipientEmail: req.body.recipientEmail || '',
      message: req.body.message || ''
    });

    res.status(201).json({
      success: true,
      giftCard: {
        ...card.toObject(),
        initialAmountPKR: fromPaisa(card.initialAmountPaisa),
        balancePKR: fromPaisa(card.balancePaisa)
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Validate gift card balance cleanly (for checkout)
// @route   GET /api/crm/gift-cards/validate/:code
exports.validateGiftCard = async (req, res, next) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const card = await GiftCard.findOne({
      code,
      isActive: true,
      expiresAt: { $gt: new Date() },
      balancePaisa: { $gt: 0 }
    }).select('code balancePaisa currency expiresAt');

    if (!card) {
      return res.status(404).json({ success: false, message: 'Gift card is invalid, expired, or empty' });
    }

    res.json({
      success: true,
      code: card.code,
      balancePKR: fromPaisa(card.balancePaisa),
      currency: card.currency,
      expiresAt: card.expiresAt
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get logged-in user's gift cards (purchased or sent to their email)
// @route   GET /api/crm/gift-cards/my
exports.getMyGiftCards = async (req, res, next) => {
  try {
    const cards = await GiftCard.find({
      $or: [{ purchasedBy: req.user._id }, { recipientEmail: req.user.email.toLowerCase() }]
    }).sort({ createdAt: -1 });
    res.json({
      success: true,
      giftCards: cards.map((c) => ({
        ...c.toObject(),
        initialAmountPKR: fromPaisa(c.initialAmountPaisa),
        balancePKR: fromPaisa(c.balancePaisa)
      }))
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin: list all gift cards
// @route   GET /api/crm/gift-cards
exports.getAllGiftCards = async (req, res, next) => {
  try {
    const cards = await GiftCard.find(scopeByTenant(req)).sort({ createdAt: -1 }).limit(100);
    res.json({
      success: true,
      giftCards: cards.map((c) => ({
        ...c.toObject(),
        initialAmountPKR: fromPaisa(c.initialAmountPaisa),
        balancePKR: fromPaisa(c.balancePaisa)
      }))
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get customer referral summary & loyalty bonus count
// @route   GET /api/crm/referral
exports.getMyReferral = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('referralCode loyaltyPoints');
    const referredUsers = await User.find({ referredBy: req.user._id }).select('name createdAt lifetimeValuePaisa');
    const rewardTxns = await LoyaltyTransaction.find({
      user: req.user._id,
      description: { $regex: 'Referral reward', $options: 'i' }
    });

    res.json({
      success: true,
      referralCode: user?.referralCode || '',
      referredCount: referredUsers.length,
      bonusPointsEarned: rewardTxns.reduce((s, t) => s + (t.points || 0), 0),
      referredFriends: referredUsers.map((f) => ({
        name: f.name,
        joinedAt: f.createdAt,
        hasOrdered: (f.lifetimeValuePaisa || 0) > 0
      }))
    });
  } catch (error) {
    next(error);
  }
};
