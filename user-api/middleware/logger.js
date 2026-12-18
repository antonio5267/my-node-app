async function loggerMiddleware(ctx, next) {
  const start = Date.now();
  await next();
  const ms = Date.now() - start;
  const ts = new Date().toISOString().slice(0, 19).replace('T', ' ');
  console.log(`[${ts}] ${ctx.method} ${ctx.url} -> ${ctx.status} (${ms}ms)`);
}
module.exports = { loggerMiddleware };