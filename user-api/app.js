require('dotenv').config();
const Koa = require('koa');
const helmet = require('koa-helmet');
const cors = require('@koa/cors');
const { connectDB, getDb } = require('./db');
const { loggerMiddleware } = require('./middleware/logger');
const { dbMiddleware } = require('./middleware/db');
const { errorMiddleware } = require('./middleware/error');
const { rateLimitMiddleware } = require('./middleware/rateLimit');
const { metricsMiddleware, register } = require('./metrics');
const { swaggerSpec } = require('./swagger');
const usersRouter = require('./routes/users');
const authRouter = require('./routes/auth');

async function bodyParser(ctx, next) {
  if (['POST', 'PUT', 'PATCH'].includes(ctx.method)) {
    const chunks = [];
    for await (const c of ctx.req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString('utf8');
    try { ctx.request.body = raw ? JSON.parse(raw) : {}; }
    catch { ctx.status = 400; ctx.body = { error: 'Invalid JSON' }; return; }
  }
  await next();
}

async function start() {
  await connectDB();
  const db = getDb();

  const app = new Koa();
  app.use(helmet());
  app.use(cors({ origin: ['http://localhost:3000', 'http://localhost:5173'] }));
  app.use(errorMiddleware);
  app.use(loggerMiddleware);
  app.use(metricsMiddleware);
  app.use(rateLimitMiddleware());
  app.use(bodyParser);
  app.use(dbMiddleware);

  app.use(async (ctx, next) => {
    if (ctx.path === '/health') {
      const dbOk = !!db;
      ctx.status = dbOk ? 200 : 503;
      ctx.body = { status: dbOk ? 'ok' : 'fail', uptime: Math.round(process.uptime()), db: dbOk ? 'connected' : 'disconnected' };
      return;
    }
    if (ctx.path === '/metrics') {
      ctx.set('Content-Type', register.contentType);
      ctx.body = await register.metrics();
      return;
    }
    if (ctx.path === '/api-docs' || ctx.path === '/api-docs/') {
      ctx.set('Content-Type', 'text/html; charset=utf-8');
      ctx.body = `<!doctype html><html><head><meta charset="utf-8"><title>Swagger UI</title>
      <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css"></head>
      <body><div id="swagger-ui"></div>
      <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
      <script>window.onload = () => { SwaggerUIBundle({ url: '/api-docs.json', dom_id: '#swagger-ui' }); };</script>
      </body></html>`;
      return;
    }
    if (ctx.path === '/api-docs.json') {
      ctx.body = swaggerSpec;
      return;
    }
    await next();
  });

  app.use(authRouter(db).routes());
  app.use(authRouter(db).allowedMethods());
  app.use(usersRouter(db).routes());
  app.use(usersRouter(db).allowedMethods());

  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`[INFO] Коа-сервер на порту ${PORT}`);
    console.log(`[INFO] Группа: ${process.env.GROUP_NAME || 'ББМО-01-23'}`);
    console.log(`[INFO] Swagger: http://localhost:${PORT}/api-docs`);
    console.log(`[INFO] Health: http://localhost:${PORT}/health`);
    console.log(`[INFO] Metrics: http://localhost:${PORT}/metrics`);
  });
}

start().catch((err) => { console.error(err); process.exit(1); });
describe('Smoke test', () => {
  test('2 + 2 = 4', () => {
    expect(2 + 2).toBe(4);
  });
});