const hits = new Map();
const WINDOW = 60 * 1000;
const LIMIT = 100;

function rateLimitMiddleware() {
  return async (ctx, next) => {
    const ip = ctx.ip || 'unknown';
    const now = Date.now();
    let entry = hits.get(ip);
    if (!entry || now > entry.reset) {
      entry = { count: 0, reset: now + WINDOW };
    }
    entry.count++;
    hits.set(ip, entry);

    ctx.set('X-RateLimit-Limit', String(LIMIT));
    ctx.set('X-RateLimit-Remaining', String(Math.max(0, LIMIT - entry.count)));

    if (entry.count > LIMIT) {
      ctx.status = 429;
      ctx.body = { error: 'Too Many Requests' };
      return;
    }
    await next();
  };
}
module.exports = { rateLimitMiddleware };