const Joi = require('joi');

const userCreateSchema = Joi.object({
  name: Joi.string().min(2).max(100).required(),
  email: Joi.string().email().required(),
  group_name: Joi.string().pattern(/^ББМО-\d{2}-\d{2}$/).required(),
  age: Joi.number().integer().min(16).max(100).optional(),
  course: Joi.number().integer().min(1).max(4).optional(),
});

const userUpdateSchema = Joi.object({
  name: Joi.string().min(2).max(100),
  email: Joi.string().email(),
  group_name: Joi.string().pattern(/^ББМО-\d{2}-\d{2}$/),
  age: Joi.number().integer().min(16).max(100),
  course: Joi.number().integer().min(1).max(4),
}).min(1);

const listQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  group_name: Joi.string().pattern(/^ББМО-\d{2}-\d{2}$/).optional(),
  course: Joi.number().integer().min(1).max(4).optional(),
  age_min: Joi.number().integer().min(16).optional(),
  age_max: Joi.number().integer().min(16).optional(),
  sort: Joi.string().valid('name', '-name', 'age', '-age', 'created_at', '-created_at', 'email', '-email').optional(),
});

module.exports = { userCreateSchema, userUpdateSchema, listQuerySchema };