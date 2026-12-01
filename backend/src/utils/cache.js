// Lightweight In-Memory TTL Cache (Zero external dependencies, instant RAM responses)

const store = new Map();

/**
 * Get cached value if present and not expired
 */
function getCache(key) {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry.value;
}

/**
 * Set cached value with TTL in milliseconds (default: 60 seconds)
 */
function setCache(key, value, ttlMs = 60000) {
  store.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

/**
 * Invalidate exact key or all keys starting with a prefix
 */
function invalidateCache(prefix) {
  for (const key of store.keys()) {
    if (key === prefix || key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}

module.exports = {
  getCache,
  setCache,
  invalidateCache,
};
