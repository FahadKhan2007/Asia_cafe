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
const CashierSession = require('../models/CashierSession');
const DiningTable = require('../models/DiningTable');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Refund = require('../models/Refund');

describe('V2 Phase 3: POS Cashier Sessions, Tables, Counter Billing & Refunds', () => {
  const createdIds = {
    users: [],
    categories: [],
    products: [],
    sessions: [],
    tables: [],
    orders: [],
    payments: [],
    refunds: []
  };

  let managerToken;
  let customerToken;
  let testProduct;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/asia_cafe');
    }

    const mgrEmail = `pos_mgr_${Date.now()}@asiacafe.test`;
    const regMgr = await request(app).post('/api/auth/register').send({
      name: 'POS Manager',
      email: mgrEmail,
      password: 'Password123!'
    });
    assert.equal(regMgr.status, 201);
    createdIds.users.push(regMgr.body.user._id);
    await User.findByIdAndUpdate(regMgr.body.user._id, { role: 'manager' });

    const loginMgr = await request(app).post('/api/auth/login').send({
      email: mgrEmail,
      password: 'Password123!'
    });
    managerToken = loginMgr.body.token;

    const custEmail = `pos_cust_${Date.now()}@asiacafe.test`;
    const regCust = await request(app).post('/api/auth/register').send({
      name: 'POS Customer',
      email: custEmail,
      password: 'Password123!'
    });
    createdIds.users.push(regCust.body.user._id);
    customerToken = regCust.body.token;

    const cat = await Category.create({
      name: `POSCat-${Date.now()}`,
      slug: `poscat-${Date.now()}`,
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500',
      isActive: true
    });
    createdIds.categories.push(cat._id);

    testProduct = await Product.create({
      name: `POS Burger ${Date.now()}`,
      slug: `pos-burger-${Date.now()}`,
      sku: `POS-${Date.now()}`,
      description: 'Double crispy burger',
      category: cat._id,
      price: 800,
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500',
      stockQuantity: 20,
      isAvailable: true
    });
    createdIds.products.push(testProduct._id);
  });

  after(async () => {
    await Promise.all([
      Refund.deleteMany({ _id: { $in: createdIds.refunds } }),
      Payment.deleteMany({ _id: { $in: createdIds.payments } }),
      Order.deleteMany({ _id: { $in: createdIds.orders } }),
      CashierSession.deleteMany({ _id: { $in: createdIds.sessions } }),
      Product.deleteMany({ _id: { $in: createdIds.products } }),
      Category.deleteMany({ _id: { $in: createdIds.categories } }),
      User.deleteMany({ _id: { $in: createdIds.users } })
    ]);
    await mongoose.connection.close();
  });

  it('Blocks customer role from POS endpoints with 403', async () => {
    const res = await request(app)
      .get('/api/pos/session/current')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(res.status, 403);
  });

  it('Opens cashier shift, fetches dining tables, bills dine-in cash order, processes refund & closes shift reconciliation', async () => {
    // 1. Open shift with Rs. 5,000 float
    const openRes = await request(app)
      .post('/api/pos/session/open')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ openingCash: 5000, terminalName: 'Test-POS-1' });
    assert.equal(openRes.status, 201);
    createdIds.sessions.push(openRes.body.session._id);

    // 2. Fetch tables
    const tablesRes = await request(app)
      .get('/api/pos/tables')
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(tablesRes.status, 200);
    assert.ok(tablesRes.body.tables.length >= 1);
    const firstTable = tablesRes.body.tables[0];

    // 3. Record Cash Pay-In Rs. 1,000
    const moveRes = await request(app)
      .post('/api/pos/session/cash-movement')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ type: 'in', amount: 1000, reason: 'Change coins added' });
    assert.equal(moveRes.status, 200);
    assert.equal(moveRes.body.session.expectedCashPaisa, 600000);

    // 4. Create POS dine-in cash order (2x Rs. 800 = Rs. 1,600) with Rs. 2,000 tendered
    const orderRes = await request(app)
      .post('/api/pos/orders')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        orderItems: [{ product: testProduct._id, quantity: 2 }],
        orderType: 'dine-in',
        tableId: firstTable._id,
        paymentMethod: 'POS Cash',
        tenderedAmount: 2000
      });
    assert.equal(orderRes.status, 201);
    const createdOrder = orderRes.body.order;
    createdIds.orders.push(createdOrder._id);
    if (createdOrder.paymentId) createdIds.payments.push(createdOrder.paymentId);

    assert.equal(createdOrder.isPosOrder, true);
    assert.equal(createdOrder.orderStatus, 'Confirmed');
    assert.ok(createdOrder.changeDue >= 0);

    // 5. Verify product stock was deducted atomically (20 -> 18)
    const prodAfterOrder = await Product.findById(testProduct._id);
    assert.equal(prodAfterOrder.stockQuantity, 18);

    // 6. Process full POS refund & verify stock restoration (18 -> 20)
    const refundRes = await request(app)
      .post(`/api/pos/orders/${createdOrder._id}/refund`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ reason: 'Customer changed mind' });
    assert.equal(refundRes.status, 200);
    createdIds.refunds.push(refundRes.body.refund._id);
    assert.equal(refundRes.body.order.paymentStatus, 'Refunded');

    const prodAfterRefund = await Product.findById(testProduct._id);
    assert.equal(prodAfterRefund.stockQuantity, 20);

    // 7. Reset table status cleanly & close shift reconciliation
    await request(app)
      .patch(`/api/pos/tables/${firstTable._id}`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ status: 'available' });

    const closeRes = await request(app)
      .post('/api/pos/session/close')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ actualCountedCash: 6000 });
    assert.equal(closeRes.status, 200);
    assert.equal(closeRes.body.session.status, 'closed');
    assert.equal(closeRes.body.session.variancePaisa, 0);
  });
});
