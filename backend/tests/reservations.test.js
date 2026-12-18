const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'asia_cafe_test_secret_key_for_ci';

const app = require('../server');
const Reservation = require('../models/Reservation');
const User = require('../models/User');

describe('Table Reservations Availability, Conflict Prevention & Admin Workflow', () => {
  const createdIds = { reservations: [], users: [] };
  let adminToken;
  const futureDate = new Date(Date.now() + 86400000 * 14).toISOString().split('T')[0];

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/asia_cafe');
    }
    const email = `rsvadmin_${Date.now()}@asiacafe.test`;
    const admin = await User.create({
      name: 'Reservation Admin',
      email,
      password: 'Password123!',
      role: 'restaurant_admin'
    });
    createdIds.users.push(admin._id);
    const loginRes = await request(app).post('/api/auth/login').send({ email, password: 'Password123!' });
    adminToken = loginRes.body.token;
  });

  after(async () => {
    await Promise.all([
      Reservation.deleteMany({ _id: { $in: createdIds.reservations } }),
      User.deleteMany({ _id: { $in: createdIds.users } })
    ]);
    await mongoose.connection.close();
  });

  it('Prevents duplicate bookings, tracks VIP Booth zone capacity, supports lookup & admin rejection', async () => {
    const slotTime = '08:00 PM';
    const r1 = await request(app).post('/api/reservations').send({
      customerName: 'Guest One',
      customerEmail: 'guest1@asiacafe.test',
      customerPhone: '+92 300 1111111',
      date: futureDate,
      time: slotTime,
      guests: 4,
      tableArea: 'VIP Booth'
    });
    assert.equal(r1.status, 201);
    createdIds.reservations.push(r1.body.reservation._id);
    const ref1 = r1.body.reservation.reservationNumber;
    assert.ok(ref1 && ref1.startsWith('RSV-'));

    // Duplicate booking for same email/phone at same date & time is rejected with 409
    const dup = await request(app).post('/api/reservations').send({
      customerName: 'Guest One Repeat',
      customerEmail: 'guest1@asiacafe.test',
      customerPhone: '+92 300 1111111',
      date: futureDate,
      time: slotTime,
      guests: 2,
      tableArea: 'Indoor Lounge'
    });
    assert.equal(dup.status, 409);

    // Second VIP Booth fills VIP Booth capacity (maxTables = 2)
    const r2 = await request(app).post('/api/reservations').send({
      customerName: 'Guest Two',
      customerEmail: 'guest2@asiacafe.test',
      customerPhone: '+92 300 2222222',
      date: futureDate,
      time: slotTime,
      guests: 4,
      tableArea: 'VIP Booth'
    });
    assert.equal(r2.status, 201);
    createdIds.reservations.push(r2.body.reservation._id);

    // Availability reports VIP Booth full
    const avail = await request(app).get(`/api/reservations/availability?date=${futureDate}&time=${encodeURIComponent(slotTime)}&guests=4`);
    assert.equal(avail.status, 200);
    assert.equal(avail.body.zones['VIP Booth'].available, false);
    assert.equal(avail.body.zones['VIP Booth'].tablesRemaining, 0);

    // Third booking in VIP Booth at same slot is rejected with 409 Conflict
    const r3 = await request(app).post('/api/reservations').send({
      customerName: 'Guest Three',
      customerEmail: 'guest3@asiacafe.test',
      customerPhone: '+92 300 3333333',
      date: futureDate,
      time: slotTime,
      guests: 4,
      tableArea: 'VIP Booth'
    });
    assert.equal(r3.status, 409);

    // Public safe lookup by ref + email returns status
    const look = await request(app).get(`/api/reservations/lookup?reservationNumber=${ref1}&email=guest1@asiacafe.test`);
    assert.equal(look.status, 200);
    assert.equal(look.body.reservation.status, 'Pending');

    // Admin can reject reservation with reason
    const rej = await request(app)
      .put(`/api/reservations/${r1.body.reservation._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Rejected', rejectionReason: 'Private VIP event booked' });
    assert.equal(rej.status, 200);
    assert.equal(rej.body.reservation.status, 'Rejected');
    assert.equal(rej.body.reservation.rejectionReason, 'Private VIP event booked');
  });
});
