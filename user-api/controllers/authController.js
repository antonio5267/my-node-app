const { AuthService } = require('../services/authService');
const Joi = require('joi');

const registerSchema = Joi.object({
  name: Joi.string().min(2).max(100).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(6).max(100).required(),
  group_name: Joi.string().pattern(/^ББМО-\d{2}-\d{2}$/).required(),
  age: Joi.number().integer().min(16).max(100).optional(),
  course: Joi.number().integer().min(1).max(4).optional(),
  role: Joi.string().valid('user', 'admin', 'moderator').optional(),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

const refreshSchema = Joi.object({
  refreshToken: Joi.string().required(),
});

module.exports = (db) => {
  const service = new AuthService(db);

  return {
    async register(ctx) {
      const { error, value } = registerSchema.validate(ctx.request.body, { abortEarly: false });
      if (error) throw error;
      const result = await service.register(value);
      ctx.status = 201;
      ctx.body = result;
    },
    async login(ctx) {
      const { error, value } = loginSchema.validate(ctx.request.body, { abortEarly: false });
      if (error) throw error;
      ctx.body = await service.login(value.email, value.password);
    },
    async refresh(ctx) {
      const { error, value } = refreshSchema.validate(ctx.request.body, { abortEarly: false });
      if (error) throw error;
      ctx.body = await service.refresh(value.refreshToken);
    },
    async logout(ctx) {
      ctx.body = { data: { message: 'Logged out' } };
    },
  };
};