const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'asia_cafe_test_secret_key_for_ci';

const app = require('../server');
const { generateTotpCode } = require('../utils/totp');
const User = require('../models/User');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Refund = require('../models/Refund');
const Tenant = require('../models/Tenant');
const Product = require('../models/Product');
const Inventory = require('../models/Inventory');
const InventoryMovement = require('../models/InventoryMovement');
const AuditLog = require('../models/AuditLog');
const { ensureCatalogSeeded } = require('../seeder');

describe('Enterprise Security, Payment Webhooks, Inventory & Tenant Isolation Suite', () => {
  const createdIds = {
    users: [],
    orders: [],
    payments: [],
    refunds: [],
    tenants: [],
    inventories: [],
    products: []
  };

  let origSafepayKey;
  let origSafepaySecret;

  before(async () => {
    origSafepayKey = process.env.SAFEPAY_API_KEY;
    origSafepaySecret = process.env.SAFEPAY_SECRET_KEY;
    process.env.SAFEPAY_API_KEY = 'sfpy_test_key';
    process.env.SAFEPAY_SECRET_KEY = 'sfpy_test_hmac_secret_123';

    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/asia_cafe');
    }
    await ensureCatalogSeeded();
  });

  after(async () => {
    if (origSafepayKey === undefined) delete process.env.SAFEPAY_API_KEY;
    else process.env.SAFEPAY_API_KEY = origSafepayKey;

    if (origSafepaySecret === undefined) delete process.env.SAFEPAY_SECRET_KEY;
    else process.env.SAFEPAY_SECRET_KEY = origSafepaySecret;

    await Promise.all([
      Refund.deleteMany({ _id: { $in: createdIds.refunds } }),
      Payment.deleteMany({ _id: { $in: createdIds.payments } }),
      InventoryMovement.deleteMany({ inventoryItem: { $in: createdIds.inventories } }),
      Order.deleteMany({ _id: { $in: createdIds.orders } }),
      Product.deleteMany({ _id: { $in: createdIds.products } }),
      Inventory.deleteMany({ _id: { $in: createdIds.inventories } }),
      Tenant.deleteMany({ _id: { $in: createdIds.tenants } }),
      User.deleteMany({ _id: { $in: createdIds.users } })
    ]);
    await mongoose.connection.close();
  });

  it('Session revocation invalidates prior JWTs immediately on logout', async () => {
    const email = `rev_${Date.now()}@asiacafe.test`;
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Revoke Tester',
      email,
      password: 'Password123!'
    });
    assert.equal(reg.status, 201);
    createdIds.users.push(reg.body.user._id);
    const token = reg.body.token;

    const meBefore = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    assert.equal(meBefore.status, 200);

    const out = await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${token}`);
    assert.equal(out.status, 200);

    const meAfter = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    assert.equal(meAfter.status, 401);
  });

  it('Supports TOTP 2FA enrollment, enforcement on login, and recovery code verification for restaurant_admin', async () => {
    const email = `admin2fa_${Date.now()}@asiacafe.test`;
    const adminUser = await User.create({
      name: '2FA Admin',
      email,
      password: 'Password123!',
      role: 'restaurant_admin'
    });
    createdIds.users.push(adminUser._id);

    const login1 = await request(app).post('/api/auth/login').send({ email, password: 'Password123!' });
    assert.equal(login1.status, 200);
    const adminToken = login1.body.token;

    const setup = await request(app).post('/api/auth/2fa/setup').set('Authorization', `Bearer ${adminToken}`);
    assert.equal(setup.status, 200);
    assert.ok(setup.body.secret);

    const totpCode = generateTotpCode(setup.body.secret);
    const verify = await request(app)
      .post('/api/auth/2fa/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ totpCode });
    assert.equal(verify.status, 200);
    assert.equal(verify.body.recoveryCodes.length, 8);

    // Login without 2FA must now be challenged with 401 requires2FA
    const challenged = await request(app).post('/api/auth/login').send({ email, password: 'Password123!' });
    assert.equal(challenged.status, 401);
    assert.equal(challenged.body.requires2FA, true);

    // Login with TOTP succeeds
    const passed = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'Password123!', totpCode: generateTotpCode(setup.body.secret) });
    assert.equal(passed.status, 200);
    assert.ok(passed.body.token);

    // Disable 2FA using recovery code + password re-auth
    const disabled = await request(app)
      .post('/api/auth/2fa/disable')
      .set('Authorization', `Bearer ${passed.body.token}`)
      .send({ password: 'Password123!', recoveryCode: verify.body.recoveryCodes[0] });
    assert.equal(disabled.status, 200);
  });

  it('Verifies payment webhooks (valid, invalid sig, amount mismatch, duplicate) & partial/full refunds', async () => {
    const email = `payadmin_${Date.now()}@asiacafe.test`;
    const superAdmin = await User.create({
      name: 'Payment SuperAdmin',
      email,
      password: 'Password123!',
      role: 'super_admin'
    });
    createdIds.users.push(superAdmin._id);

    const login = await request(app).post('/api/auth/login').send({ email, password: 'Password123!' });
    const adminToken = login.body.token;

    const sampleProd = await Product.findOne({ isAvailable: true });
    assert.ok(sampleProd);

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Idempotency-Key', `ord-idem-${Date.now()}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        orderItems: [{ product: sampleProd._id.toString(), quantity: 1, size: 'Regular' }],
        customerInfo: { name: 'Pay Tester', email, phone: '+923001112233' },
        orderType: 'pickup',
        paymentMethod: 'Online Payment',
        paymentProvider: 'safepay'
      });
    assert.equal(orderRes.status, 201);
    const order = orderRes.body.order;
    createdIds.orders.push(order._id);

    const idemPayKey = `pay-idem-${Date.now()}`;
    const init1 = await request(app)
      .post('/api/payments/initiate')
      .set('Idempotency-Key', idemPayKey)
      .send({ orderId: order._id, provider: 'safepay' });
    assert.equal(init1.status, 200);
    createdIds.payments.push(init1.body.paymentId);
    const merchantRef = init1.body.merchantRef;

    // Replay with same Idempotency-Key returns existing payment cleanly
    const initReplay = await request(app)
      .post('/api/payments/initiate')
      .set('Idempotency-Key', idemPayKey)
      .send({ orderId: order._id, provider: 'safepay' });
    assert.equal(initReplay.status, 200);
    assert.equal(initReplay.body.idempotentReplay, true);

    // 1. Invalid signature (including wrong length to ensure no RangeError)
    const badSigRes = await request(app)
      .post('/api/payments/webhook/safepay')
      .set('x-sfpy-signature', 'short_bad_sig')
      .send({ merchant_ref: merchantRef, state: 'PAID' });
    assert.equal(badSigRes.status, 401);

    const signBody = (obj) => {
      const raw = JSON.stringify(obj);
      const sig = crypto.createHmac('sha256', process.env.SAFEPAY_SECRET_KEY).update(raw).digest('hex');
      return { raw, sig };
    };

    // 2. Amount mismatch fails validation
    const mismatchPayload = {
      event_id: 'evt_mismatch_1',
      merchant_ref: merchantRef,
      state: 'PAID',
      amount: 100, // incorrect amount
      currency: 'PKR'
    };
    const mSigned = signBody(mismatchPayload);
    const mismatchRes = await request(app)
      .post('/api/payments/webhook/safepay')
      .set('Content-Type', 'application/json')
      .set('x-sfpy-signature', mSigned.sig)
      .send(mSigned.raw);
    assert.equal(mismatchRes.status, 400);

    // Reset payment back to Processing for valid retry simulation
    await Payment.findByIdAndUpdate(init1.body.paymentId, { status: 'Processing' });

    // 3. Valid webhook marks Paid
    const validPayload = {
      event_id: 'evt_valid_1',
      tracker: 'trk_valid_1',
      merchant_ref: merchantRef,
      state: 'PAID',
      amount: order.minorUnitSnapshot.totalPaisa,
      currency: 'PKR'
    };
    const vSigned = signBody(validPayload);
    const validRes = await request(app)
      .post('/api/payments/webhook/safepay')
      .set('Content-Type', 'application/json')
      .set('x-sfpy-signature', vSigned.sig)
      .send(vSigned.raw);
    assert.equal(validRes.status, 200);
    assert.equal(validRes.body.status, 'Paid');

    // 4. Duplicate webhook ignored idempotently
    const dupRes = await request(app)
      .post('/api/payments/webhook/safepay')
      .set('Content-Type', 'application/json')
      .set('x-sfpy-signature', vSigned.sig)
      .send(vSigned.raw);
    assert.equal(dupRes.status, 200);
    assert.equal(dupRes.body.duplicate, true);

    // 5. Partial refund + remaining refund
    const partRefund = await request(app)
      .post(`/api/payments/${init1.body.paymentId}/refund`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amountPaisa: 10000, reason: 'Missing drink' });
    assert.equal(partRefund.status, 200);
    assert.equal(partRefund.body.payment.status, 'Partially Refunded');
    createdIds.refunds.push(partRefund.body.refund._id);

    const fullRefund = await request(app)
      .post(`/api/payments/${init1.body.paymentId}/refund`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Rest of order refunded' });
    assert.equal(fullRefund.status, 200);
    assert.equal(fullRefund.body.payment.status, 'Refunded');
    createdIds.refunds.push(fullRefund.body.refund._id);
  });

  it('Deducts BOM inventory on confirmation & restores stock exactly once on cancellation', async () => {
    const email = `invadmin_${Date.now()}@asiacafe.test`;
    const admin = await User.create({ name: 'Inv Admin', email, password: 'Password123!', role: 'super_admin' });
    createdIds.users.push(admin._id);
    const login = await request(app).post('/api/auth/login').send({ email, password: 'Password123!' });
    const token = login.body.token;

    const inv = await Inventory.create({
      name: 'Test Angus Patty',
      sku: `INV-TST-${Date.now()}`,
      category: 'Proteins',
      unit: 'pcs',
      quantity: 20,
      minStock: 2,
      purchaseCost: 200
    });
    createdIds.inventories.push(inv._id);

    const catRes = await request(app).get('/api/categories');
    const prod = await Product.create({
      name: 'Atomic Test Burger',
      description: 'Test product for stock deduction/restoration',
      price: 1000,
      category: catRes.body.categories[0]._id,
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400',
      stockQuantity: 10,
      isAvailable: true,
      inventoryRecipe: [{ inventoryItem: inv._id, quantityRequired: 2, wastagePercent: 0 }]
    });
    createdIds.products.push(prod._id);

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        orderItems: [{ product: prod._id.toString(), quantity: 2 }],
        customerInfo: { name: 'Inv Customer', email, phone: '+923001112233' },
        orderType: 'pickup'
      });
    assert.equal(orderRes.status, 201);
    const orderId = orderRes.body.order._id;
    createdIds.orders.push(orderId);

    // Confirm order -> deducts 2 products (10->8) and 4 patties (20->16)
    const conf = await request(app)
      .put(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Confirmed' });
    assert.equal(conf.status, 200);

    let updatedInv = await Inventory.findById(inv._id);
    let updatedProd = await Product.findById(prod._id);
    assert.equal(updatedInv.quantity, 16);
    assert.equal(updatedProd.stockQuantity, 8);

    // Cancel order -> restores stock back to 20 & 10
    const canc = await request(app)
      .put(`/api/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'Changed mind' });
    assert.equal(canc.status, 200);

    updatedInv = await Inventory.findById(inv._id);
    updatedProd = await Product.findById(prod._id);
    assert.equal(updatedInv.quantity, 20);
    assert.equal(updatedProd.stockQuantity, 10);

    // Invalid transition after Cancelled must fail with 400
    const badTrans = await request(app)
      .put(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Delivered' });
    assert.equal(badTrans.status, 400);
  });

  it('Enforces strict multi-tenant data isolation between Restaurant A and Restaurant B', async () => {
    const [tenantA, tenantB] = await Tenant.create([
      { name: 'Lahore Flagship', slug: `lahore-${Date.now()}` },
      { name: 'Karachi Clifton', slug: `karachi-${Date.now()}` }
    ]);
    createdIds.tenants.push(tenantA._id, tenantB._id);

    const adminEmail = `tenanta_${Date.now()}@asiacafe.test`;
    const tenantAdminA = await User.create({
      name: 'Tenant A Admin',
      email: adminEmail,
      password: 'Password123!',
      role: 'restaurant_admin',
      tenantId: tenantA._id
    });
    createdIds.users.push(tenantAdminA._id);

    const login = await request(app).post('/api/auth/login').send({ email: adminEmail, password: 'Password123!' });
    const tokenA = login.body.token;

    // Cross-tenant header pointing to Tenant B must fail with 403
    const crossTenant = await request(app)
      .get('/api/inventory')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('X-Tenant-ID', tenantB._id.toString());
    assert.equal(crossTenant.status, 403);

    // Same-tenant header passes cleanly
    const sameTenant = await request(app)
      .get('/api/inventory')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('X-Tenant-ID', tenantA._id.toString());
    assert.equal(sameTenant.status, 200);
  });
});
