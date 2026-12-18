async function errorMiddleware(ctx, next) {
  // В HTTP-заголовках запрещена кириллица, поэтому используем ASCII-транслит группы
  ctx.set('X-Group', 'BBMO-01-23');

  try {
    await next();
    if (ctx.status === 404 && !ctx.body) {
      ctx.status = 404;
      ctx.body = { error: 'Not Found' };
    }
  } catch (err) {
    let status = err.status || 500;
    let body = { error: err.message || 'Internal Server Error' };

    if (err.isJoi || err.name === 'ValidationError') {
      status = 400;
      body = {
        error: 'Validation failed',
        details: (err.details || []).map((d) => ({
          field: d.path ? d.path.join('.') : d.context?.key || 'field',
          message: d.message,
        })),
      };
    } else if (err.code === 11000) {
      status = 409;
      body = { error: 'Email already exists', status: 409 };
    } else if (err.name === 'BSONError' || /ObjectId/i.test(err.message || '')) {
      status = 400;
      body = { error: 'Invalid ID format' };
    } else if (err.status) {
      body = { error: err.message, status };
    }

    ctx.status = status;
    ctx.body = body;
  }
}

module.exports = { errorMiddleware };