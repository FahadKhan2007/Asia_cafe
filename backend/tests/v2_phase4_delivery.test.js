const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'asia_cafe_test_secret_key_for_ci';

const app = require('../server');
const User = require('../models/User');
const Staff = require('../models/Staff');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Delivery = require('../models/Delivery');

describe('V2 Phase 4: Delivery GPS Telemetry, OTP Security & Rider Earnings', () => {
  const createdIds = {
    users: [],
    staff: [],
    categories: [],
    products: [],
    orders: [],
    deliveries: []
  };

  let adminToken;
  let riderToken;
  let otherRiderToken;
  let riderStaffId;
  let customerToken;
  let testProduct;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/asia_cafe');
    }

    const mkUser = async (prefix, role) => {
      const email = `${prefix}_${Date.now()}@asiacafe.test`;
      const reg = await request(app).post('/api/auth/register').send({
        name: prefix,
        email,
        password: 'Password123!'
      });
      createdIds.users.push(reg.body.user._id);
      if (role !== 'customer') {
        await User.findByIdAndUpdate(reg.body.user._id, { role });
      }
      const login = await request(app).post('/api/auth/login').send({ email, password: 'Password123!' });
      return { token: login.body.token, userId: reg.body.user._id };
    };

    const adm = await mkUser('del_adm', 'restaurant_admin');
    adminToken = adm.token;

    const r1 = await mkUser('rider1', 'delivery_staff');
    riderToken = r1.token;
    const s1 = await Staff.create({ user: r1.userId, role: 'delivery_staff', vehicleType: 'Bike' });
    createdIds.staff.push(s1._id);
    riderStaffId = s1._id;

    const r2 = await mkUser('rider2', 'delivery_staff');
    otherRiderToken = r2.token;
    const s2 = await Staff.create({ user: r2.userId, role: 'delivery_staff', vehicleType: 'Bike' });
    createdIds.staff.push(s2._id);

    const cust = await mkUser('del_cust', 'customer');
    customerToken = cust.token;

    const cat = await Category.create({
      name: `DelCat-${Date.now()}`,
      slug: `delcat-${Date.now()}`,
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500',
      isActive: true
    });
    createdIds.categories.push(cat._id);

    testProduct = await Product.create({
      name: `Delivery Meal ${Date.now()}`,
      slug: `del-meal-${Date.now()}`,
      sku: `DEL-${Date.now()}`,
      description: 'Hot meal combo',
      category: cat._id,
      price: 1200,
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500',
      stockQuantity: 25,
      isAvailable: true
    });
    createdIds.products.push(testProduct._id);
  });

  after(async () => {
    await Promise.all([
      Delivery.deleteMany({ _id: { $in: createdIds.deliveries } }),
      Order.deleteMany({ _id: { $in: createdIds.orders } }),
      Staff.deleteMany({ _id: { $in: createdIds.staff } }),
      Product.deleteMany({ _id: { $in: createdIds.products } }),
      Category.deleteMany({ _id: { $in: createdIds.categories } }),
      User.deleteMany({ _id: { $in: createdIds.users } })
    ]);
    await mongoose.connection.close();
  });

  it('Assigns rider with 4-digit OTP, hides OTP from rider, validates GPS telemetry, verifies OTP & tracks rider earnings', async () => {
    // Customer places delivery order
    const ordRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderItems: [{ product: testProduct._id, quantity: 1 }],
        customerInfo: { name: 'GPS Customer', phone: '+923001112233', email: 'gpscust@asiacafe.test' },
        orderType: 'delivery',
        deliveryZone: 'Gulberg & Liberty',
        shippingAddress: { address: 'Street 9', city: 'Lahore', area: 'Gulberg & Liberty' }
      });
    assert.equal(ordRes.status, 201);
    const order = ordRes.body.order;
    createdIds.orders.push(order._id);

    // Admin assigns rider1
    const assignRes = await request(app)
      .post('/api/staff/assign-delivery')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ orderId: order._id, staffId: riderStaffId });
    assert.equal(assignRes.status, 200);
    const deliveryId = assignRes.body.delivery._id;
    createdIds.deliveries.push(deliveryId);
    const actualOtp = assignRes.body.delivery.deliveryOtp;
    assert.match(actualOtp, /^\d{4}$/);

    // Rider list hides customer OTP and email PII
    const riderList = await request(app)
      .get('/api/staff/my-deliveries')
      .set('Authorization', `Bearer ${riderToken}`);
    assert.equal(riderList.status, 200);
    const myDel = riderList.body.deliveries.find((d) => d._id === deliveryId);
    assert.ok(myDel);
    assert.equal(myDel.deliveryOtp, undefined);
    assert.equal(myDel.order.customerInfo.email, undefined);

    // Unassigned rider2 cannot push GPS or complete rider1's delivery
    const spoofGps = await request(app)
      .post(`/api/staff/deliveries/${deliveryId}/location`)
      .set('Authorization', `Bearer ${otherRiderToken}`)
      .send({ lat: 31.5204, lng: 74.3587 });
    assert.equal(spoofGps.status, 403);

    // Assigned rider1 pushes real GPS coordinates (invalid coords rejected cleanly)
    const badGps = await request(app)
      .post(`/api/staff/deliveries/${deliveryId}/location`)
      .set('Authorization', `Bearer ${riderToken}`)
      .send({ lat: 999, lng: 74.35 });
    assert.equal(badGps.status, 400);

    const goodGps = await request(app)
      .post(`/api/staff/deliveries/${deliveryId}/location`)
      .set('Authorization', `Bearer ${riderToken}`)
      .send({ lat: 31.5204, lng: 74.3587 });
    assert.equal(goodGps.status, 200);
    assert.equal(goodGps.body.currentLocation.lat, 31.5204);

    // Customer tracking with trackingToken sees live location AND OTP
    const trackRes = await request(app).get(
      `/api/orders/track/${order.orderNumber}?token=${order.trackingToken}`
    );
    assert.equal(trackRes.status, 200);
    assert.equal(trackRes.body.order.deliveryTracking.currentLocation.lat, 31.5204);
    assert.equal(trackRes.body.order.deliveryTracking.deliveryOtp, actualOtp);

    // Rider cannot mark Delivered with wrong OTP
    const wrongOtpRes = await request(app)
      .put(`/api/staff/deliveries/${deliveryId}/status`)
      .set('Authorization', `Bearer ${riderToken}`)
      .send({ status: 'Delivered', otp: '0000' });
    assert.equal(wrongOtpRes.status, 400);

    // Rider marks Delivered with matching OTP -> succeeds and updates earnings
    const okRes = await request(app)
      .put(`/api/staff/deliveries/${deliveryId}/status`)
      .set('Authorization', `Bearer ${riderToken}`)
      .send({ status: 'Delivered', otp: actualOtp, proofImageUrl: 'https://example.com/proof.jpg' });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.delivery.otpVerified, true);

    const analyticsRes = await request(app)
      .get('/api/staff/rider-analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(analyticsRes.status, 200);
    assert.ok(analyticsRes.body.riders.length >= 1);
  });
});
