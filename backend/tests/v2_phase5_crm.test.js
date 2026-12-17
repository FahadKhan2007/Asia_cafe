const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'asia_cafe_test_secret_key_for_ci';

const app = require('../server');
const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Order = require('../models/Order');
const GiftCard = require('../models/GiftCard');
const MarketingCampaign = require('../models/MarketingCampaign');

describe('V2 Phase 5: Digital Gift Cards, Referrals, Segmentation, Abandoned Carts & Opt-out Campaigns', () => {
  const createdIds = {
    users: [],
    categories: [],
    products: [],
    orders: [],
    giftCards: [],
    campaigns: []
  };

  let adminToken;
  let referrerUser;
  let referrerToken;
  let referredToken;
  let testProduct;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/asia_cafe');
    }

    const admEmail = `crm_adm_${Date.now()}@asiacafe.test`;
    const regAdm = await request(app).post('/api/auth/register').send({
      name: 'CRM Admin',
      email: admEmail,
      password: 'Password123!'
    });
    createdIds.users.push(regAdm.body.user._id);
    await User.findByIdAndUpdate(regAdm.body.user._id, { role: 'restaurant_admin' });
    adminToken = (await request(app).post('/api/auth/login').send({ email: admEmail, password: 'Password123!' })).body.token;

    const refEmail = `referrer_${Date.now()}@asiacafe.test`;
    const regRef = await request(app).post('/api/auth/register').send({
      name: 'Referrer Friend',
      email: refEmail,
      password: 'Password123!'
    });
    referrerUser = regRef.body.user;
    referrerToken = regRef.body.token;
    createdIds.users.push(referrerUser._id);

    const cat = await Category.create({
      name: `CrmCat-${Date.now()}`,
      slug: `crmcat-${Date.now()}`,
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500',
      isActive: true
    });
    createdIds.categories.push(cat._id);

    testProduct = await Product.create({
      name: `CRM Combo ${Date.now()}`,
      slug: `crm-combo-${Date.now()}`,
      sku: `CRM-${Date.now()}`,
      description: 'Special combo meal',
      category: cat._id,
      price: 1000,
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500',
      stockQuantity: 30,
      isAvailable: true
    });
    createdIds.products.push(testProduct._id);
  });

  after(async () => {
    await Promise.all([
      MarketingCampaign.deleteMany({ _id: { $in: createdIds.campaigns } }),
      GiftCard.deleteMany({ _id: { $in: createdIds.giftCards } }),
      Order.deleteMany({ _id: { $in: createdIds.orders } }),
      Product.deleteMany({ _id: { $in: createdIds.products } }),
      Category.deleteMany({ _id: { $in: createdIds.categories } }),
      User.deleteMany({ _id: { $in: createdIds.users } })
    ]);
    await mongoose.connection.close();
  });

  it('Issues a digital gift card, validates it, and deducts exact paisas at checkout', async () => {
    const gcRes = await request(app)
      .post('/api/crm/gift-cards')
      .set('Authorization', `Bearer ${referrerToken}`)
      .send({ amount: 600, recipientName: 'Ali', recipientEmail: 'ali@asiacafe.test' });
    assert.equal(gcRes.status, 201);
    const code = gcRes.body.giftCard.code;
    createdIds.giftCards.push(gcRes.body.giftCard._id);

    const valRes = await request(app).get(`/api/crm/gift-cards/validate/${code}`);
    assert.equal(valRes.status, 200);
    assert.equal(valRes.body.balancePKR, 600);

    // Order Rs. 1,000 pickup item using Rs. 600 gift card
    const ordRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${referrerToken}`)
      .send({
        orderItems: [{ product: testProduct._id, quantity: 1 }],
        customerInfo: { name: 'Gift User', phone: '+923001234567', email: referrerUser.email },
        orderType: 'pickup',
        giftCardCode: code
      });
    assert.equal(ordRes.status, 201);
    createdIds.orders.push(ordRes.body.order._id);
    assert.equal(ordRes.body.order.giftCardCode, code);
    assert.equal(ordRes.body.order.giftCardDiscount, 600);

    const valAfter = await request(app).get(`/api/crm/gift-cards/validate/${code}`);
    assert.equal(valAfter.status, 404);
  });

  it('Credits 250 loyalty points to referrer when referred user completes first order', async () => {
    const email = `referred_${Date.now()}@asiacafe.test`;
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Referred Buyer',
      email,
      password: 'Password123!',
      referralCode: referrerUser.referralCode
    });
    assert.equal(reg.status, 201);
    createdIds.users.push(reg.body.user._id);
    referredToken = reg.body.token;

    const ordRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${referredToken}`)
      .send({
        orderItems: [{ product: testProduct._id, quantity: 1 }],
        customerInfo: { name: 'Referred Buyer', phone: '+923001234599', email },
        orderType: 'pickup'
      });
    assert.equal(ordRes.status, 201);
    createdIds.orders.push(ordRes.body.order._id);

    const refSummary = await request(app)
      .get('/api/crm/referral')
      .set('Authorization', `Bearer ${referrerToken}`);
    assert.equal(refSummary.status, 200);
    assert.equal(refSummary.body.referredCount, 1);
    assert.equal(refSummary.body.bonusPointsEarned, 250);
  });

  it('Computes customer segmentation and respects opt-out preferences on campaign dispatch', async () => {
    // Opt out referred user from all comms
    await request(app)
      .put('/api/crm/preferences')
      .set('Authorization', `Bearer ${referredToken}`)
      .send({ marketingEmails: false, smsPromos: false, pushNotifications: false });

    const segRes = await request(app)
      .get('/api/crm/segments')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(segRes.status, 200);
    assert.ok(segRes.body.customers.length >= 2);

    const createCamp = await request(app)
      .post('/api/crm/campaigns')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Weekend Blast',
        type: 'promotional',
        segment: 'all',
        channel: 'in_app',
        subject: 'Weekend Burger Fest',
        message: 'Get 20% off burgers!'
      });
    assert.equal(createCamp.status, 201);
    createdIds.campaigns.push(createCamp.body.campaign._id);

    const sendCamp = await request(app)
      .post(`/api/crm/campaigns/${createCamp.body.campaign._id}/send`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(sendCamp.status, 200);
    assert.ok(sendCamp.body.campaign.stats.skippedOptOutCount >= 1);
  });
});
