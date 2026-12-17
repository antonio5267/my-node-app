const store = new Map();
const stats = { hits: 0, misses: 0 };
const TTL = 60 * 1000;

function getCacheStats() {
  const total = stats.hits + stats.misses;
  return {
    hits: stats.hits,
    misses: stats.misses,
    keys: store.size,
    hitRate: total ? Number((stats.hits / total).toFixed(2)) : 0,
  };
}

function invalidateAll() { store.clear(); }

async function cacheMiddleware(ctx, next) {
  const bypass = ctx.path.startsWith('/api/metrics') || ctx.path.startsWith('/api/cache');

  if (ctx.method !== 'GET') {
    await next();
    if (ctx.status >= 200 && ctx.status < 300) invalidateAll();
    return;
  }

  if (bypass) { await next(); return; }

  const key = ctx.url;
  const entry = store.get(key);
  const now = Date.now();

  if (entry && entry.expires > now) {
    stats.hits++;
    ctx.set('X-Cache', 'HIT');
    ctx.body = entry.body;
    return;
  }

  stats.misses++;
  ctx.set('X-Cache', 'MISS');
  await next();

  if (ctx.status === 200 && ctx.body !== undefined) {
    store.set(key, { body: ctx.body, expires: now + TTL });
  }
}

module.exports = { cacheMiddleware, getCacheStats, invalidateAll };