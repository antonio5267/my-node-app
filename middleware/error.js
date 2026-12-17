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

    if (err.code === 'ER_DUP_ENTRY') {
      status = 409;
      code = 'CONFLICT';
    } else if (err.code === 'ER_NO_REFERENCED_ROW' || err.code === 'ER_NO_REFERENCED_ROW_2') {
      status = 400;
      code = 'BAD_REQUEST';
    } else if (err.code === 'ECONNREFUSED') {
      status = 503;
      code = 'SERVICE_UNAVAILABLE';
    } else if (err.validation) {
      status = 400;
      code = 'VALIDATION_ERROR';
    }

    ctx.status = status;
    ctx.body = {
      error: {
        code,
        message: err.message,
        ...(err.transaction ? { transaction: err.transaction } : {}),
      },
    };
  }
}

module.exports = { errorMiddleware };