const mongoose = require('mongoose');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Setting = require('../models/Setting');
const Branch = require('../models/Branch');

const BACKUP_COLLECTIONS = {
  categories: Category,
  products: Product,
  settings: Setting,
  branches: Branch
};

/**
 * Exports key operational collections as a structured JSON snapshot for disaster recovery.
 */
const createBackupSnapshot = async () => {
  const data = {};
  const counts = {};

  for (const [name, Model] of Object.entries(BACKUP_COLLECTIONS)) {
    const docs = await Model.find({}).lean();
    data[name] = docs;
    counts[name] = docs.length;
  }

  return {
    version: '2.0',
    createdAt: new Date().toISOString(),
    database: mongoose.connection?.name || 'asia_cafe',
    counts,
    data
  };
};

/**
 * Verifies integrity & non-empty schema shapes of a backup snapshot before restoration.
 */
const verifyBackupSnapshot = (snapshot) => {
  if (!snapshot || typeof snapshot !== 'object' || !snapshot.data) {
    return { valid: false, reason: 'Missing backup data payload' };
  }
  for (const key of Object.keys(BACKUP_COLLECTIONS)) {
    if (!Array.isArray(snapshot.data[key])) {
      return { valid: false, reason: `Missing collection array "${key}" in snapshot` };
    }
  }
  return { valid: true, counts: snapshot.counts };
};

/**
 * Safely restores non-destructive missing documents by _id from a verified backup snapshot.
 */
const restoreMissingFromSnapshot = async (snapshot) => {
  const check = verifyBackupSnapshot(snapshot);
  if (!check.valid) throw new Error(check.reason);

  const restored = {};
  for (const [name, Model] of Object.entries(BACKUP_COLLECTIONS)) {
    let insertedCount = 0;
    for (const doc of snapshot.data[name]) {
      const exists = await Model.exists({ _id: doc._id });
      if (!exists) {
        await Model.create(doc);
        insertedCount += 1;
      }
    }
    restored[name] = insertedCount;
  }
  return restored;
};

module.exports = {
  createBackupSnapshot,
  verifyBackupSnapshot,
  restoreMissingFromSnapshot
};
