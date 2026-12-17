const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'asia_cafe_test_secret_key_for_ci';

const app = require('../server');
const User = require('../models/User');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Category = require('../models/Category');

describe('V2 Phase 2: Brute-force Lockout, Device Sessions, Phone Validation, OTP & Scheduled Orders', () => {
  const createdIds = {
    users: [],
    orders: [],
    products: [],
    categories: []
  };

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/asia_cafe');
    }
  });

  after(async () => {
    await Promise.all([
      Order.deleteMany({ _id: { $in: createdIds.orders } }),
      Product.deleteMany({ _id: { $in: createdIds.products } }),
      Category.deleteMany({ _id: { $in: createdIds.categories } }),
      User.deleteMany({ _id: { $in: createdIds.users } })
    ]);
    await mongoose.connection.close();
  });

  it('Enforces Pakistani phone validation and auto-generates unique referral code on register', async () => {
    const email = `pkphone_${Date.now()}@asiacafe.test`;
    const badRes = await request(app).post('/api/auth/register').send({
      name: 'Bad Phone',
      email,
      password: 'Password123!',
      phone: '12345'
    });
    assert.equal(badRes.status, 400);

    const goodRes = await request(app).post('/api/auth/register').send({
      name: 'Valid PK User',
      email,
      password: 'Password123!',
      phone: '03001234567'
    });
    assert.equal(goodRes.status, 201);
    createdIds.users.push(goodRes.body.user._id);
    assert.ok(goodRes.body.user.referralCode);
  });

  it('Locks account with 423 after 5 consecutive failed logins (brute-force protection)', async () => {
    const email = `lock_${Date.now()}@asiacafe.test`;
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Brute Guard',
      email,
      password: 'CorrectPassword123!'
    });
    assert.equal(reg.status, 201);
    createdIds.users.push(reg.body.user._id);

    for (let i = 0; i < 5; i += 1) {
      const fail = await request(app).post('/api/auth/login').send({
        email,
        password: 'WrongPassword!'
      });
      assert.equal(fail.status, 401);
    }

    const sixth = await request(app).post('/api/auth/login').send({
      email,
      password: 'WrongPassword!'
    });
    assert.equal(sixth.status, 423);

    const blockedEvenIfCorrect = await request(app).post('/api/auth/login').send({
      email,
      password: 'CorrectPassword123!'
    });
    assert.equal(blockedEvenIfCorrect.status, 423);
  });

  it('Lists active device sessions and selectively revokes a target session without breaking sibling sessions', async () => {
    const email = `sess_${Date.now()}@asiacafe.test`;
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Multi Device User',
      email,
      password: 'Password123!'
    });
    assert.equal(reg.status, 201);
    createdIds.users.push(reg.body.user._id);
    const token1 = reg.body.token;

    const login2 = await request(app)
      .post('/api/auth/login')
      .set('User-Agent', 'AsiaCafe-SecondDevice/2.0')
      .send({ email, password: 'Password123!' });
    assert.equal(login2.status, 200);
    const token2 = login2.body.token;

    const listRes = await request(app).get('/api/auth/sessions').set('Authorization', `Bearer ${token1}`);
    assert.equal(listRes.status, 200);
    assert.ok(listRes.body.sessions.length >= 2);

    const secondSession = listRes.body.sessions.find((s) =>
      String(s.userAgent || s.device || '').includes('AsiaCafe-SecondDevice')
    );
    assert.ok(secondSession);

    const revRes = await request(app)
      .delete(`/api/auth/sessions/${secondSession.sessionId}`)
      .set('Authorization', `Bearer ${token1}`);
    assert.equal(revRes.status, 200);

    const checkToken2 = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token2}`);
    assert.equal(checkToken2.status, 401);

    const checkToken1 = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token1}`);
    assert.equal(checkToken1.status, 200);
  });

  it('Verifies email OTP and phone OTP honestly without faking delivery flags', async () => {
    const email = `otp_${Date.now()}@asiacafe.test`;
    const reg = await request(app).post('/api/auth/register').send({
      name: 'OTP User',
      email,
      password: 'Password123!',
      phone: '+923001234568'
    });
    assert.equal(reg.status, 201);
    createdIds.users.push(reg.body.user._id);
    const token = reg.body.token;

    const sendEmail = await request(app).post('/api/auth/verify/send-email-otp').set('Authorization', `Bearer ${token}`);
    assert.equal(sendEmail.status, 200);
    assert.ok(sendEmail.body.testOnlyOtp);

    const confirmEmail = await request(app)
      .post('/api/auth/verify/confirm-email')
      .set('Authorization', `Bearer ${token}`)
      .send({ otp: sendEmail.body.testOnlyOtp });
    assert.equal(confirmEmail.status, 200);
    assert.equal(confirmEmail.body.emailVerified, true);

    const sendPhone = await request(app)
      .post('/api/auth/verify/send-phone-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: '+923001234568' });
    assert.equal(sendPhone.status, 200);
    assert.equal(sendPhone.body.simulated, true);
    assert.ok(sendPhone.body.testOnlyOtp);

    const confirmPhone = await request(app)
      .post('/api/auth/verify/confirm-phone')
      .set('Authorization', `Bearer ${token}`)
      .send({ otp: sendPhone.body.testOnlyOtp });
    assert.equal(confirmPhone.status, 200);
    assert.equal(confirmPhone.body.phoneVerified, true);
  });

  it('Persists scheduled order metadata and landmark on POST /api/orders', async () => {
    const cat = await Category.create({
      name: `Cat-${Date.now()}`,
      slug: `cat-${Date.now()}`,
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500',
      isActive: true
    });
    createdIds.categories.push(cat._id);
    const prod = await Product.create({
      name: `Zinger-${Date.now()}`,
      slug: `zinger-${Date.now()}`,
      sku: `ZNG-${Date.now()}`,
      description: 'Crispy fillet burger',
      category: cat._id,
      price: 650,
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=700',
      stockQuantity: 25,
      isAvailable: true
    });
    createdIds.products.push(prod._id);

    const futureDate = new Date(Date.now() + 3600 * 1000).toISOString();
    const orderRes = await request(app).post('/api/orders').send({
      orderItems: [{ product: prod._id, quantity: 1 }],
      customerInfo: { name: 'Scheduled Buyer', phone: '+923009876543', email: 'sched@asiacafe.test' },
      orderType: 'delivery',
      deliveryZone: 'Gulberg & Liberty',
      shippingAddress: {
        address: 'House 22, Block C',
        city: 'Lahore',
        area: 'Gulberg & Liberty',
        landmark: 'Opposite Liberty Park'
      },
      isScheduled: true,
      scheduledFor: futureDate,
      paymentMethod: 'Cash on Delivery'
    });
    assert.equal(orderRes.status, 201);
    createdIds.orders.push(orderRes.body.order._id);
    assert.equal(orderRes.body.order.isScheduled, true);
    assert.equal(orderRes.body.order.shippingAddress.landmark, 'Opposite Liberty Park');
  });
});
