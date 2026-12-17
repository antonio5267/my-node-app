module.exports = (dao, client, broadcast) => ({
  async list(ctx) {
    ctx.body = await dao.findAll(ctx.query);
  },
  async getOne(ctx) {
    const doc = await dao.findById(ctx.params.id);
    if (!doc) { ctx.status = 404; ctx.body = { error: { message: 'Не найден' } }; return; }
    ctx.body = doc;
  },
  async create(ctx) {
    const created = await dao.create(ctx.request.body);
    broadcast({ type: 'insert', doc: created });
    ctx.status = 201;
    ctx.body = created;
  },
  async update(ctx) {
    const res = await dao.update(ctx.params.id, ctx.request.body);
    broadcast({ type: 'update', id: ctx.params.id });
    ctx.body = res;
  },
  async remove(ctx) {
    const res = await dao.delete(ctx.params.id);
    broadcast({ type: 'delete', id: ctx.params.id });
    ctx.body = res;
  },
  async stats(ctx) {
    ctx.body = await dao.getStats();
  },
  async search(ctx) {
    const found = await dao.search(ctx.query.q);
    ctx.body = { found: found.length, data: found };
  },
  async batch(ctx) {
    const res = await dao.batchCreate(client, ctx.request.body);
    broadcast({ type: 'batch', count: res.inserted });
    ctx.status = 201;
    ctx.body = res;
  },
});