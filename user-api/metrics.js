const client = require('prom-client');

const register = new client.Registry();
client.collectDefaultMetrics({ register });

const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'path', 'status'],
  registers: [register],
});

function metricsMiddleware(ctx, next) {
  return next().then(() => {
    const path = ctx.routePath || ctx.path;
    httpRequestsTotal.inc({ method: ctx.method, path, status: String(ctx.status) });
  });
}

module.exports = { register, metricsMiddleware };