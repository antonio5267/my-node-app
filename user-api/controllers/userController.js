const { UserService } = require('../services/userService');
const { userCreateSchema, userUpdateSchema, listQuerySchema } = require('../schemas/userSchema');

module.exports = (db) => {
  const service = new UserService(db);

  return {
    async list(ctx) {
      const { error, value } = listQuerySchema.validate(ctx.query, { abortEarly: false, convert: true });
      if (error) throw error;

      const { page, limit, group_name, course, age_min, age_max, sort } = value;
      const filter = {};
      if (group_name) filter.group_name = group_name;
      if (course) filter.course = course;
      if (age_min !== undefined || age_max !== undefined) {
        filter.age = {};
        if (age_min !== undefined) filter.age.$gte = age_min;
        if (age_max !== undefined) filter.age.$lte = age_max;
      }

      let sortObj = { created_at: -1 };
      if (sort) {
        if (sort.startsWith('-')) sortObj = { [sort.slice(1)]: -1 };
        else sortObj = { [sort]: 1 };
      }

      const { data, total } = await service.listUsers({
        filter, sort: sortObj, limit, skip: (page - 1) * limit,
      });

      ctx.body = {
        data,
        pagination: { total, page, limit, pages: Math.ceil(total / limit) || 1 },
      };
    },

    async getOne(ctx) { ctx.body = { data: await service.getUser(ctx.params.id) }; },

    async create(ctx) {
      const { error, value } = userCreateSchema.validate(ctx.request.body, { abortEarly: false });
      if (error) throw error;
      const created = await service.createUser(value);
      ctx.status = 201;
      ctx.body = { data: created };
    },

    async update(ctx) {
      const { error, value } = userUpdateSchema.validate(ctx.request.body, { abortEarly: false });
      if (error) throw error;
      const updated = await service.updateUser(ctx.params.id, value);
      ctx.body = { data: updated };
    },

    async remove(ctx) { ctx.body = { data: await service.deleteUser(ctx.params.id) }; },

    async search(ctx) {
      const q = ctx.query.q || '';
      const data = await service.searchUsers(q);
      ctx.body = { found: data.length, data };
    },

    async stats(ctx) { ctx.body = await service.getStats(); },

    async exportCSV(ctx) {
      const csv = await service.exportCSV();
      ctx.set('Content-Type', 'text/csv; charset=utf-8');
      ctx.set('Content-Disposition', 'attachment; filename="users.csv"');
      ctx.body = csv;
    },
  };
};