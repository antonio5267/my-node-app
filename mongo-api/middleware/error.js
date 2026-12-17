async function errorMiddleware(ctx, next) {
  try {
    await next();
    if (ctx.status === 404 && !ctx.body) {
      ctx.status = 404;
      ctx.body = { error: { code: 'NOT_FOUND', message: 'Маршрут не найден' } };
    }
  } catch (err) {
    let status = err.status || 500;
    let code = err.code || 'INTERNAL_ERROR';

    if (err.code === 11000) { status = 409; code = 'CONFLICT'; }
    else if (err.validation) { status = 400; code = 'VALIDATION_ERROR'; }
    else if (err.name === 'BSONError' || /ObjectId/i.test(err.message || '')) { status = 400; code = 'BAD_ID'; }
    else if (err.code === 'ECONNREFUSED') { status = 503; code = 'SERVICE_UNAVAILABLE'; }

    ctx.status = status;
    ctx.body = { error: { code, message: err.message } };
  }
}

module.exports = { errorMiddleware };