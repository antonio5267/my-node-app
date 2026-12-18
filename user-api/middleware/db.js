const { getDb } = require('../db');

async function dbMiddleware(ctx, next) {
  ctx.db = getDb();
  ctx.collection = getDb().collection('users');
  await next();
}
module.exports = { dbMiddleware };