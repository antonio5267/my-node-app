const service = require('../services/studentService');

module.exports = {
  async list(ctx) {
    ctx.body = await service.list(ctx.db, ctx.query);
  },
  async getOne(ctx) {
    ctx.body = await service.getById(ctx.db, Number(ctx.params.id));
  },
  async create(ctx) {
    const created = await service.create(ctx.db, ctx.request.body);
    ctx.status = 201;
    ctx.body = created;
  },
  async update(ctx) {
    ctx.body = await service.update(ctx.db, Number(ctx.params.id), ctx.request.body);
  },
  async remove(ctx) {
    ctx.body = await service.remove(ctx.db, Number(ctx.params.id));
  },
  async stats(ctx) {
    ctx.body = await service.getStats(ctx.db);
  },
  async batch(ctx) {
    const res = await service.batchCreate(ctx.db.pool, ctx.request.body);
    ctx.status = 201;
    ctx.body = res;
  },
};