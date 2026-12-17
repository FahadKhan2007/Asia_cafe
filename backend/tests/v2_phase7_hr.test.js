const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'asia_cafe_test_secret_key_for_ci';

const app = require('../server');
const User = require('../models/User');
const Staff = require('../models/Staff');
const Attendance = require('../models/Attendance');
const ShiftSchedule = require('../models/ShiftSchedule');
const LeaveRequest = require('../models/LeaveRequest');
const PayrollRecord = require('../models/PayrollRecord');

describe('V2 Phase 7: Employee Attendance, Shifts, Leave Requests & Payroll', () => {
  const createdIds = {
    users: [],
    staff: [],
    attendance: [],
    shifts: [],
    leaves: [],
    payroll: []
  };

  let adminToken;
  let staffToken;
  let staffDoc;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/asia_cafe');
    }

    const admEmail = `hr_adm_${Date.now()}@asiacafe.test`;
    const regAdm = await request(app).post('/api/auth/register').send({
      name: 'HR Admin',
      email: admEmail,
      password: 'Password123!'
    });
    createdIds.users.push(regAdm.body.user._id);
    await User.findByIdAndUpdate(regAdm.body.user._id, { role: 'restaurant_admin' });
    adminToken = (await request(app).post('/api/auth/login').send({ email: admEmail, password: 'Password123!' })).body.token;

    const stfEmail = `hr_chef_${Date.now()}@asiacafe.test`;
    const regStf = await request(app).post('/api/auth/register').send({
      name: 'Chef Bilal',
      email: stfEmail,
      password: 'Password123!'
    });
    createdIds.users.push(regStf.body.user._id);
    await User.findByIdAndUpdate(regStf.body.user._id, { role: 'kitchen_staff' });
    staffToken = (await request(app).post('/api/auth/login').send({ email: stfEmail, password: 'Password123!' })).body.token;

    staffDoc = await Staff.create({
      user: regStf.body.user._id,
      role: 'kitchen_staff',
      department: 'Kitchen',
      baseSalaryPaisa: 6000000
    });
    createdIds.staff.push(staffDoc._id);
  });

  after(async () => {
    await Promise.all([
      PayrollRecord.deleteMany({ _id: { $in: createdIds.payroll } }),
      LeaveRequest.deleteMany({ _id: { $in: createdIds.leaves } }),
      ShiftSchedule.deleteMany({ _id: { $in: createdIds.shifts } }),
      Attendance.deleteMany({ _id: { $in: createdIds.attendance } }),
      Staff.deleteMany({ _id: { $in: createdIds.staff } }),
      User.deleteMany({ _id: { $in: createdIds.users } })
    ]);
    await mongoose.connection.close();
  });

  it('Records clock-in/clock-out, schedules shift, approves leave, and generates & pays PKR payroll', async () => {
    const today = new Date().toISOString().split('T')[0];
    const month = today.slice(0, 7);

    const cin = await request(app)
      .post('/api/hr/attendance/clock-in')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ date: today });
    assert.equal(cin.status, 201);
    createdIds.attendance.push(cin.body.attendance._id);

    const cout = await request(app)
      .post('/api/hr/attendance/clock-out')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ date: today });
    assert.equal(cout.status, 200);
    assert.ok(cout.body.attendance.hoursWorked > 0);

    const shRes = await request(app)
      .post('/api/hr/shifts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ staffId: staffDoc._id, date: today, shiftName: 'Morning', station: 'Burgers' });
    assert.equal(shRes.status, 201);
    createdIds.shifts.push(shRes.body.shift._id);

    const lvRes = await request(app)
      .post('/api/hr/leave')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ leaveType: 'Casual', startDate: today, endDate: today, reason: 'Family event' });
    assert.equal(lvRes.status, 201);
    createdIds.leaves.push(lvRes.body.leave._id);

    const appLv = await request(app)
      .patch(`/api/hr/leave/${lvRes.body.leave._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved' });
    assert.equal(appLv.status, 200);
    assert.equal(appLv.body.leave.status, 'approved');

    const genPay = await request(app)
      .post('/api/hr/payroll/generate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ month, defaultBonusPKR: 5000 });
    assert.equal(genPay.status, 201);
    for (const p of genPay.body.payroll) createdIds.payroll.push(p._id);

    const chefPay = genPay.body.payroll.find((p) => p.staff.toString() === staffDoc._id.toString());
    assert.ok(chefPay);
    assert.equal(chefPay.netPayPaisa, 6500000);

    const payRes = await request(app)
      .patch(`/api/hr/payroll/${chefPay._id}/pay`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(payRes.status, 200);
    assert.equal(payRes.body.record.status, 'paid');
  });
});
