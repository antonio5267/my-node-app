const groupModel = require('../models/groupModel');

module.exports = {
  async list(ctx) {
    ctx.body = await groupModel.findAll(ctx.db);
  },
  async create(ctx) {
    const { name } = ctx.request.body;
    if (!name || !/^ББМО-\d{2}-\d{2}$/.test(name)) {
      const err = new Error('name: формат ББМО-XX-XX');
      err.validation = ['name'];
      throw err;
    }
    const created = await groupModel.create(ctx.db, name);
    ctx.status = 201;
    ctx.body = created;
  },
  async students(ctx) {
    const id = Number(ctx.params.id);
    const group = await groupModel.findById(ctx.db, id);
    if (!group) {
      const err = new Error('Группа не найдена');
      err.status = 404;
      throw err;
    }
    const [rows] = await ctx.db.query(
      'SELECT id, name, group_name, course, grade FROM students WHERE group_name = ? ORDER BY id',
      [group.name]
    );
    ctx.body = { group, students: rows };
  },
};