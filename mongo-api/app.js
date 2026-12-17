require('dotenv').config();
const Koa = require('koa');
const { WebSocketServer } = require('ws');
const { connectMongo, getDb } = require('./config/mongo');
const { errorMiddleware } = require('./middleware/error');
const { cacheMiddleware } = require('./middleware/cache');
const createRouter = require('./routes');

async function bodyParser(ctx, next) {
  if (['POST', 'PUT', 'PATCH'].includes(ctx.method)) {
    const chunks = [];
    for await (const c of ctx.req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString('utf8');
    try { ctx.request.body = raw ? JSON.parse(raw) : {}; }
    catch { ctx.status = 400; ctx.body = { error: { code: 'INVALID_JSON' } }; return; }
  }
  await next();
}

async function start() {
  await connectMongo();

  // Индексы
  const db = getDb();
  await db.collection('students').createIndex({ group_name: 1 });
  await db.collection('students').createIndex({ name: 'text' });
  console.log('[INFO] Индексы созданы: group_name_1, name_text');

  // WebSocket
  const wss = new WebSocketServer({ port: 3001 });
  const broadcast = (msg) => {
    const data = JSON.stringify(msg);
    for (const client of wss.clients) {
      if (client.readyState === 1) client.send(data);
    }
  };
  wss.on('connection', () => {
    console.log('[WS] Клиент подключён');
  });
  console.log('[INFO] WebSocket на порту 3001');

  // Change Stream -> WebSocket
  const stream = db.collection('students').watch();
  (async () => {
    try {
      for await (const change of stream) {
        const msg = { type: change.operationType, doc: change.fullDocument || change.documentKey };
        console.log(`[CHANGE] ${change.operationType}:`, JSON.stringify(msg.doc).slice(0, 120));
        broadcast(msg);
      }
    } catch (e) { /* closed */ }
  })();
  console.log('[INFO] Change Stream запущен');

  // Koa
  const app = new Koa();
  app.use(errorMiddleware);
  app.use(bodyParser);
  app.use(cacheMiddleware);
  app.use(createRouter(broadcast).routes());
  app.use(createRouter(broadcast).allowedMethods());

  app.listen(3000, () => console.log('[INFO] Кoa-сервер на порту 3000'));
}

start().catch((err) => { console.error(err); process.exit(1); });