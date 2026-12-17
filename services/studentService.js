const model = require('../models/studentModel');

function validateStudent(data) {
  const errors = [];
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length < 2 || data.name.trim().length > 100) {
    errors.push('name: от 2 до 100 символов');
  }
  if (!data.group_name || !/^ББМО-\d{2}-\d{2}$/.test(data.group_name)) {
    errors.push('group_name: формат ББМО-XX-XX');
  }
  if (!Number.isInteger(Number(data.course)) || Number(data.course) < 1 || Number(data.course) > 4) {
    errors.push('course: целое от 1 до 4');
  }
  if (data.grade !== undefined && data.grade !== null) {
    const g = Number(data.grade);
    if (Number.isNaN(g) || g < 0 || g > 5) errors.push('grade: от 0 до 5');
  }
  if (errors.length) {
    const err = new Error(errors.join('; '));
    err.validation = errors;
    throw err;
  }
}

async function create(db, data) {
  validateStudent(data);
  return model.create(db, {
    name: data.name.trim(),
    group_name: data.group_name,
    course: Number(data.course),
    grade: data.grade === undefined || data.grade === null ? null : Number(data.grade),
  });
}

async function list(db, query) {
  return model.findAll(db, {
    limit: query.limit,
    offset: query.offset,
    group_name: query.group_name,
    course: query.course,
  });
}

async function getById(db, id) {
  const student = await model.findById(db, id);
  if (!student) {
    const err = new Error('Студент не найден');
    err.status = 404;
    throw err;
  }
  return student;
}

async function update(db, id, data) {
  if (data.name !== undefined) validateStudent({ name: data.name, group_name: 'ББМО-01-23', course: 1 });
  const res = await model.update(db, id, data);
  if (!res.affectedRows) {
    const err = new Error('Студент не найден');
    err.status = 404;
    throw err;
  }
  return res;
}

async function remove(db, id) {
  const res = await model.deleteById(db, id);
  if (!res.affectedRows) {
    const err = new Error('Студент не найден');
    err.status = 404;
    throw err;
  }
  return res;
}

module.exports = {
  create,
  list,
  getById,
  update,
  remove,
  getStats: (db) => model.getStats(db),
  batchCreate: (pool, items) => {
    if (!Array.isArray(items) || !items.length) {
      const err = new Error('Ожидается непустой массив студентов');
      err.status = 400;
      throw err;
    }
    return model.batchCreate(pool, items);
  },
};