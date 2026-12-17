const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'asia_cafe_test_secret_key_for_ci';

const app = require('../server');
const User = require('../models/User');
const Branch = require('../models/Branch');
const BranchInventory = require('../models/BranchInventory');
const Inventory = require('../models/Inventory');

describe('V2 Phase 8: Multi-Branch, Franchise Plans & Cross-Branch Isolation', () => {
  const createdIds = { users: [], branches: [], inventories: [], branchInventories: [] };
  let superToken;
  let branchAMgrToken;
  let invItem;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/asia_cafe');
    }

    const suEmail = `br_su_${Date.now()}@asiacafe.test`;
    const regSu = await request(app).post('/api/auth/register').send({
      name: 'Franchise SuperAdmin',
      email: suEmail,
      password: 'Password123!'
    });
    createdIds.users.push(regSu.body.user._id);
    await User.findByIdAndUpdate(regSu.body.user._id, { role: 'super_admin' });
    superToken = (await request(app).post('/api/auth/login').send({ email: suEmail, password: 'Password123!' })).body.token;

    invItem = await Inventory.create({
      name: `Branch Fries ${Date.now()}`,
      category: 'Produce',
      unit: 'kg',
      quantity: 500,
      minStock: 20,
      purchaseCost: 350
    });
    createdIds.inventories.push(invItem._id);
  });

  after(async () => {
    await Promise.all([
      BranchInventory.deleteMany({ branch: { $in: createdIds.branches } }),
      Branch.deleteMany({ _id: { $in: createdIds.branches } }),
      Inventory.deleteMany({ _id: { $in: createdIds.inventories } }),
      User.deleteMany({ _id: { $in: createdIds.users } })
    ]);
    await mongoose.connection.close();
  });

  it('Creates two branches, isolates branch-manager inventory access with 403, and computes comparison analytics', async () => {
    const brA = await request(app)
      .post('/api/branches')
      .set('Authorization', `Bearer ${superToken}`)
      .send({ name: 'Gulberg Flagship', code: `GUL-${Date.now().toString().slice(-4)}`, city: 'Lahore', address: 'MM Alam Rd' });
    assert.equal(brA.status, 201);
    createdIds.branches.push(brA.body.branch._id);

    const brB = await request(app)
      .post('/api/branches')
      .set('Authorization', `Bearer ${superToken}`)
      .send({ name: 'Clifton Franchise', code: `KHI-${Date.now().toString().slice(-4)}`, city: 'Karachi', address: 'Block 4 Clifton', subscriptionPlan: 'Pro' });
    assert.equal(brB.status, 201);
    createdIds.branches.push(brB.body.branch._id);

    // Assign manager strictly to Branch A
    const mgrEmail = `br_mgrA_${Date.now()}@asiacafe.test`;
    const regMgr = await request(app).post('/api/auth/register').send({
      name: 'Manager Branch A',
      email: mgrEmail,
      password: 'Password123!'
    });
    createdIds.users.push(regMgr.body.user._id);
    await User.findByIdAndUpdate(regMgr.body.user._id, { role: 'manager', branchId: brA.body.branch._id });
    branchAMgrToken = (await request(app).post('/api/auth/login').send({ email: mgrEmail, password: 'Password123!' })).body.token;

    // Manager A can manage Branch A inventory
    const okPut = await request(app)
      .put(`/api/branches/${brA.body.branch._id}/inventory`)
      .set('Authorization', `Bearer ${branchAMgrToken}`)
      .send({ inventoryItemId: invItem._id, quantity: 75 });
    assert.equal(okPut.status, 200);

    // Manager A is blocked from Branch B inventory
    const crossGet = await request(app)
      .get(`/api/branches/${brB.body.branch._id}/inventory`)
      .set('Authorization', `Bearer ${branchAMgrToken}`);
    assert.equal(crossGet.status, 403);

    // Franchise comparison analytics
    const cmpRes = await request(app)
      .get('/api/branches/analytics/comparison')
      .set('Authorization', `Bearer ${superToken}`);
    assert.equal(cmpRes.status, 200);
    assert.ok(cmpRes.body.comparisons.length >= 2);
  });
});
