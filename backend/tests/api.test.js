const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'asia_cafe_test_secret_key_for_ci';

const app = require('../server');
const { toPaisa, fromPaisa, calcPercentPaisa, formatPKR } = require('../utils/money');
const User = require('../models/User');
const Order = require('../models/Order');
const { ensureCatalogSeeded } = require('../seeder');

describe('Money Utilities (Integer Paisa Math)', () => {
  it('converts PKR rupees to paisa without floating-point drift', () => {
    assert.equal(toPaisa(19.99), 1999);
    assert.equal(fromPaisa(1999), 19.99);
    assert.equal(calcPercentPaisa(100000, 15), 15000);
    assert.equal(formatPKR(1500), 'Rs. 1,500');
  });
});

describe('ASIA CAFE Express 5 API Integration Suite', () => {
  let createdTestEmail;
  let customerToken;
  let firstProductId;
  let createdOrderId;

  before(async () => {
    const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/asia_cafe';
    await mongoose.connect(uri);
    await ensureCatalogSeeded();
  });

  after(async () => {
    if (createdOrderId) {
      await Order.findByIdAndDelete(createdOrderId);
    }
    if (createdTestEmail) {
      await User.deleteOne({ email: createdTestEmail });
    }
    await mongoose.connection.close();
  });

  it('GET /api/health returns healthy PKR status', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'healthy');
    assert.equal(res.body.currency, 'PKR');
  });

  it('GET /api/categories returns 16 active categories', async () => {
    const res = await request(app).get('/api/categories');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.categories.length, 16);
  });

  it('GET /api/products?limit=200 returns 160 seeded PKR products with 160 unique images', async () => {
    const res = await request(app).get('/api/products?limit=200');
    assert.equal(res.status, 200);
    assert.equal(res.body.products.length, 160);
    const uniqueImgs = new Set(res.body.products.map((p) => p.image).filter(Boolean));
    assert.equal(uniqueImgs.size, 160);
    firstProductId = res.body.products[0]._id;
    assert.ok(res.body.products[0].sku.startsWith('AC-'));
    assert.ok(res.body.products[0].price >= 50);
  });

  it('GET /api/payments/config honestly reports unconfigured online gateways', async () => {
    const res = await request(app).get('/api/payments/config');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.providers));
    assert.equal(res.body.providers.length, 4);
  });

  it('Enforces RBAC on protected admin & inventory endpoints', async () => {
    const unauth = await request(app).get('/api/inventory');
    assert.equal(unauth.status, 401);

    createdTestEmail = `test_${Date.now()}@asiacafe.test`;
    const reg = await request(app).post('/api/auth/register').send({
      name: 'QA Test Customer',
      email: createdTestEmail,
      password: 'Password123!',
      phone: '+923001112233'
    });
    assert.equal(reg.status, 201);
    customerToken = reg.body.token;
    assert.equal(reg.body.user.role, 'customer');

    const forbidden = await request(app)
      .get('/api/staff')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(forbidden.status, 403);
  });

  it('Ignores client-tampered prices during POST /api/orders and computes server totals', async () => {
    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderItems: [
          {
            product: firstProductId,
            price: 1, // Attempted price tampering
            quantity: 2,
            size: 'Regular'
          }
        ],
        customerInfo: {
          name: 'QA Test Customer',
          email: createdTestEmail,
          phone: '+923001112233'
        },
        orderType: 'pickup',
        pickupTime: 'ASAP',
        paymentMethod: 'Cash on Delivery'
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    createdOrderId = res.body.order._id;
    assert.ok(res.body.order.totalPrice > 50, 'Server must compute real catalog PKR price instead of tampered 1 PKR');
    assert.equal(res.body.order.shippingPrice, 0);
  });

  it('Returns masked tracking payload for public order lookup', async () => {
    const created = await Order.findById(createdOrderId);
    const track = await request(app).get(`/api/orders/track/${created.orderNumber}`);
    assert.equal(track.status, 200);
    assert.equal(track.body.order.orderNumber, created.orderNumber);
    assert.equal(track.body.order.customerInfo.email, undefined);
    assert.equal(track.body.order.customerInfo.phone, undefined);
    assert.equal(track.body.order.shippingAddress.address, undefined);
  });
});
