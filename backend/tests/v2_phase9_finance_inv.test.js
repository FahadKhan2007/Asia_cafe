const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'asia_cafe_test_secret_key_for_ci';

const app = require('../server');
const User = require('../models/User');
const Inventory = require('../models/Inventory');
const Branch = require('../models/Branch');
const BranchInventory = require('../models/BranchInventory');
const StockTransfer = require('../models/StockTransfer');
const StockReconciliation = require('../models/StockReconciliation');

describe('V2 Phase 9: Batches & Expiry, Inter-Branch Transfers, Stock Reconciliation & P&L Basis', () => {
  const createdIds = {
    users: [],
    inventories: [],
    branches: [],
    transfers: [],
    reconciliations: []
  };

  let adminToken;
  let invDoc;
  let branchDoc;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/asia_cafe');
    }

    const email = `fin_adm_${Date.now()}@asiacafe.test`;
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Finance Admin',
      email,
      password: 'Password123!'
    });
    createdIds.users.push(reg.body.user._id);
    await User.findByIdAndUpdate(reg.body.user._id, { role: 'restaurant_admin' });
    adminToken = (await request(app).post('/api/auth/login').send({ email, password: 'Password123!' })).body.token;

    invDoc = await Inventory.create({
      name: `Cheddar Cheese ${Date.now()}`,
      category: 'Dairy',
      unit: 'kg',
      quantity: 100,
      minStock: 10,
      purchaseCost: 1200
    });
    createdIds.inventories.push(invDoc._id);

    const br = await request(app)
      .post('/api/branches')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Johar Town', code: `JT-${Date.now().toString().slice(-4)}`, city: 'Lahore', address: 'Johar G1' });
    branchDoc = br.body.branch;
    createdIds.branches.push(branchDoc._id);
  });

  after(async () => {
    await Promise.all([
      StockReconciliation.deleteMany({ _id: { $in: createdIds.reconciliations } }),
      StockTransfer.deleteMany({ _id: { $in: createdIds.transfers } }),
      BranchInventory.deleteMany({ branch: { $in: createdIds.branches } }),
      Branch.deleteMany({ _id: { $in: createdIds.branches } }),
      Inventory.deleteMany({ _id: { $in: createdIds.inventories } }),
      User.deleteMany({ _id: { $in: createdIds.users } })
    ]);
    await mongoose.connection.close();
  });

  it('Tracks batch expiry alerts, completes inter-branch transfer, reconciles physical stock & distinguishes profit accounting basis', async () => {
    const soonDate = new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0];
    const batchRes = await request(app)
      .post(`/api/inventory/${invDoc._id}/batches`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ batchNumber: 'CHZ-001', quantity: 20, expiryDate: soonDate });
    assert.equal(batchRes.status, 201);
    assert.equal(batchRes.body.item.quantity, 120);

    const expRes = await request(app)
      .get('/api/inventory/expiring?days=10')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(expRes.status, 200);
    assert.ok(expRes.body.expiring.some((b) => b.batchNumber === 'CHZ-001'));

    const xferRes = await request(app)
      .post('/api/inventory/transfers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ toBranch: branchDoc._id, inventoryItemId: invDoc._id, quantity: 30, notes: 'Weekly branch restock' });
    assert.equal(xferRes.status, 201);
    createdIds.transfers.push(xferRes.body.transfer._id);

    const doneXfer = await request(app)
      .patch(`/api/inventory/transfers/${xferRes.body.transfer._id}/complete`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(doneXfer.status, 200);
    assert.equal(doneXfer.body.transfer.status, 'completed');

    // Central inventory is now 120 - 30 = 90; physical count says 85 (variance -5)
    const recRes = await request(app)
      .post('/api/inventory/reconcile')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ inventoryItemId: invDoc._id, countedQty: 85, reason: 'Evaporation / slice loss' });
    assert.equal(recRes.status, 201);
    createdIds.reconciliations.push(recRes.body.reconciliation._id);
    assert.equal(recRes.body.reconciliation.varianceQty, -5);

    const profRes = await request(app)
      .get('/api/expenses/profit-summary?range=30d')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(profRes.status, 200);
    assert.ok(profRes.body.summary.accountingBasis);
    assert.ok(profRes.body.summary.grossProfitPKR !== undefined);
  });
});
