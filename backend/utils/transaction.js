const mongoose = require('mongoose');

/**
 * Checks whether the current MongoDB connection supports multi-document ACID transactions (Replica Set / Sharded).
 */
const supportsTransactions = () => {
  try {
    const desc = mongoose.connection?.client?.topology?.description;
    const type = desc?.type || '';
    return ['ReplicaSetWithPrimary', 'ReplicaSetNoPrimary', 'Sharded'].includes(type);
  } catch {
    return false;
  }
};

/**
 * Executes a callback inside a MongoDB ACID transaction when supported (Atlas / Replica Set),
 * or invokes it directly with session=null when running on a standalone local MongoDB instance.
 */
const runWithOptionalTransaction = async (fn) => {
  if (!supportsTransactions()) {
    return fn(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};

module.exports = { supportsTransactions, runWithOptionalTransaction };
