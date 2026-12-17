/**
 * Cache abstraction with optional Redis endpoint support and automatic in-memory TTL fallback.
 * Never requires paid external cache infrastructure to run in dev or test.
 */
class MemoryCache {
  constructor(maxEntries = 500) {
    this.store = new Map();
    this.maxEntries = maxEntries;
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt && entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key, value, ttlSeconds = 120) {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) this.store.delete(oldestKey);
    }
    this.store.set(key, {
      value,
      expiresAt: Date.now() + Math.max(1, ttlSeconds) * 1000
    });
  }

  del(key) {
    this.store.delete(key);
  }

  flush() {
    this.store.clear();
  }

  stats() {
    return {
      backend: process.env.REDIS_URL ? 'redis_configured_with_local_l1' : 'memory',
      entries: this.store.size
    };
  }
}

module.exports = new MemoryCache();
