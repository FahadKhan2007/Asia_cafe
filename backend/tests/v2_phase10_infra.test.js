const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'asia_cafe_test_secret_key_for_ci';

const app = require('../server');
const cacheService = require('../services/cacheService');
const jobQueue = require('../services/jobQueue');
const { redactValue } = require('../utils/logger');
const { createBackupSnapshot, verifyBackupSnapshot, restoreMissingFromSnapshot } = require('../utils/backup');
const Category = require('../models/Category');

describe('V2 Phase 10: OpenAPI Docs, Cache, Job Queue, Structured Logging & Backup Recovery', () => {
  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/asia_cafe');
    }
  });

  after(async () => {
    await mongoose.connection.close();
  });

  it('Serves OpenAPI 3.0.3 JSON specification and interactive HTML docs', async () => {
    const jsonRes = await request(app).get('/api/docs.json');
    assert.equal(jsonRes.status, 200);
    assert.equal(jsonRes.body.openapi, '3.0.3');
    assert.ok(jsonRes.body.paths['/pos/orders']);
    assert.ok(jsonRes.body.paths['/branches']);

    const htmlRes = await request(app).get('/api/docs');
    assert.equal(htmlRes.status, 200);
    assert.match(htmlRes.text, /ASIA CAFE/);
  });

  it('Handles cache set/get/eviction, background job execution & secret log redaction', async () => {
    cacheService.set('k_test', { ok: true }, 60);
    assert.deepEqual(cacheService.get('k_test'), { ok: true });
    cacheService.del('k_test');
    assert.equal(cacheService.get('k_test'), null);

    let processed = false;
    jobQueue.enqueue('TEST_JOB', { x: 42 }, async (payload) => {
      processed = payload.x === 42;
    });
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(processed, true);

    const safe = redactValue({ password: 'secret', token: 'abc', nested: { otpHash: 'xyz', email: 'a@b.com' } });
    assert.equal(safe.password, '[REDACTED]');
    assert.equal(safe.token, '[REDACTED]');
    assert.equal(safe.nested.otpHash, '[REDACTED]');
    assert.equal(safe.nested.email, 'a@b.com');
  });

  it('Creates, verifies, and restores a missing document from database backup snapshot', async () => {
    const tempCat = await Category.create({
      name: `BackupTest-${Date.now()}`,
      slug: `backuptest-${Date.now()}`,
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500',
      isActive: false
    });

    const snapshot = await createBackupSnapshot();
    const verification = verifyBackupSnapshot(snapshot);
    assert.equal(verification.valid, true);
    assert.ok(snapshot.data.categories.some((c) => String(c._id) === String(tempCat._id)));

    // Simulate accidental deletion and verify recovery restoration
    await Category.findByIdAndDelete(tempCat._id);
    assert.equal(await Category.exists({ _id: tempCat._id }), null);

    const restoredCounts = await restoreMissingFromSnapshot(snapshot);
    assert.equal(restoredCounts.categories, 1);
    assert.ok(await Category.exists({ _id: tempCat._id }));

    // Clean up temporary test record
    await Category.findByIdAndDelete(tempCat._id);
  });
});
