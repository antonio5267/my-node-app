require('dotenv').config();
const Koa = require('koa');
const router = require('./routes');
const { errorMiddleware } = require('./middleware/error');
const { dbMiddleware } = require('./middleware/db');
const { cacheMiddleware } = require('./middleware/cache');

const app = new Koa();

async function bodyParser(ctx, next) {
  if (['POST', 'PUT', 'PATCH'].includes(ctx.method)) {
    const chunks = [];
    let size = 0;
    for await (const chunk of ctx.req) {
      size += chunk.length;
      if (size > 100 * 1024) {
        ctx.status = 413;
        ctx.body = { error: { code: 'PAYLOAD_TOO_LARGE', message: 'Тело запроса > 100KB' } };
        return;
      }
      chunks.push(chunk);
    }
    const raw = Buffer.concat(chunks).toString('utf8');
    if (raw) {
      try {
        ctx.request.body = JSON.parse(raw);
      } catch {
        ctx.status = 400;
        ctx.body = { error: { code: 'INVALID_JSON', message: 'Некорректный JSON' } };
        return;
      }
    } else {
      ctx.request.body = {};
    }
  }
  await next();
}

app.use(errorMiddleware);
app.use(bodyParser);
app.use(dbMiddleware);
app.use(cacheMiddleware);
app.use(router.routes());
app.use(router.allowedMethods());

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`[INFO] Кoa-сервер запущен на порту ${PORT}`);
});