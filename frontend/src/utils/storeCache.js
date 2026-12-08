import { API_BASE_URL } from '../constants/api';

// In-memory cache + in-flight request deduplication (prevents duplicate API calls)
const memCache = new Map();
const inFlight = new Map();

const STORAGE_PREFIX = 'techla_swr_v1_';

function readSession(key) {
  try {
    const raw = sessionStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeSession(key, data) {
  try {
    sessionStorage.setItem(
      STORAGE_PREFIX + key,
      JSON.stringify({ data, savedAt: Date.now() })
    );
  } catch {
    // Ignore quota errors (e.g. large base64 payloads) — in-memory cache still works!
  }
}

/**
 * Synchronously get cached data if available (for instant 0ms first render!)
 */
export function getCachedData(key) {
  const mem = memCache.get(key);
  if (mem) return mem.data;
  const sess = readSession(key);
  if (sess) {
    memCache.set(key, sess);
    return sess.data;
  }
  return null;
}

/**
 * Fetch with request deduplication + stale-while-revalidate caching
 */
export async function fetchCached(key, path, { ttlMs = 30000, force = false } = {}) {
  const now = Date.now();
  const cached = memCache.get(key) || readSession(key);

  if (!force && cached && now - cached.savedAt < ttlMs) {
    memCache.set(key, cached);
    return cached.data;
  }

  // Deduplicate simultaneous calls to the exact same endpoint
  if (inFlight.has(key)) {
    return inFlight.get(key);
  }

  const reqPromise = fetch(`${API_BASE_URL}${path}`)
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const entry = { data, savedAt: Date.now() };
      memCache.set(key, entry);
      writeSession(key, data);
      return data;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, reqPromise);
  return reqPromise;
}

export function invalidateClientCache(key) {
  if (!key) {
    memCache.clear();
    return;
  }
  memCache.delete(key);
  try {
    sessionStorage.removeItem(STORAGE_PREFIX + key);
  } catch {
    // ignore
  }
}

// Convenience helpers
export const getCachedProducts = () => getCachedData('products');
export const fetchProductsCached = (opts) => fetchCached('products', '/products', { ttlMs: 30000, ...opts });

export const getCachedSettings = () => getCachedData('settings');
export const fetchSettingsCached = (opts) => fetchCached('settings', '/settings', { ttlMs: 120000, ...opts });

export const getCachedStoreCards = () => getCachedData('store-cards');
export const fetchStoreCardsCached = (opts) => fetchCached('store-cards', '/categories/store-cards', { ttlMs: 120000, ...opts });

export const getCachedCategories = () => getCachedData('categories');
export const fetchCategoriesCached = (opts) => fetchCached('categories', '/categories', { ttlMs: 120000, ...opts });

export const getCachedBanners = () => getCachedData('banners');
export const fetchBannersCached = (opts) => fetchCached('banners', '/categories/banners', { ttlMs: 30000, ...opts });

export const getCachedRatingsSummary = () => getCachedData('ratings-summary');
export const fetchRatingsSummaryCached = (opts) => fetchCached('ratings-summary', '/reviews/summary', { ttlMs: 30000, ...opts });
