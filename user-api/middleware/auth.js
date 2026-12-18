const jwt = require('jsonwebtoken');
const SECRET = process.env.JWT_SECRET || 'super_secret_lab24_key';

async function authMiddleware(ctx, next) {
  const header = ctx.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    ctx.status = 401;
    ctx.body = { error: 'Unauthorized' };
    return;
  }
  try {
    ctx.user = jwt.verify(token, SECRET);
  } catch (e) {
    ctx.status = 401;
    ctx.body = { error: 'Invalid or expired token' };
    return;
  }
  await next();
}

function requireRole(...roles) {
  return async (ctx, next) => {
    if (!ctx.user || !roles.includes(ctx.user.role)) {
      ctx.status = 403;
      ctx.body = { error: `Forbidden: ${roles.join(' or ')} role required` };
      return;
    }
    await next();
  };
}

module.exports = { authMiddleware, requireRole };