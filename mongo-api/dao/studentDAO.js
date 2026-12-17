const { ObjectId } = require('mongodb');
const { recordOp } = require('../config/metrics');

class StudentDAO {
  constructor(db) {
    this.db = db;
    this.collection = db.collection('students');
  }

  validate(data, isUpdate = false) {
    const errors = [];
    if (!isUpdate || data.name !== undefined) {
      if (!data.name || typeof data.name !== 'string' || data.name.trim().length < 2) {
        errors.push('name: минимум 2 символа');
      }
    }
    if (!isUpdate || data.group_name !== undefined) {
      if (!data.group_name || !/^ББМО-\d{2}-\d{2}$/.test(data.group_name)) {
        errors.push('group_name: формат ББМО-XX-XX');
      }
    }
    if (data.course !== undefined && (Number(data.course) < 1 || Number(data.course) > 4)) {
      errors.push('course: от 1 до 4');
    }
    if (data.grade !== undefined && data.grade !== null && (Number(data.grade) < 0 || Number(data.grade) > 5)) {
      errors.push('grade: от 0 до 5');
    }
    if (errors.length) {
      const err = new Error(errors.join('; '));
      err.status = 400;
      err.validation = errors;
      throw err;
    }
  }

  async create(data) {
    this.validate(data, false);
    const start = Date.now();
    try {
      const doc = {
        name: data.name.trim(),
        group_name: data.group_name,
        course: Number(data.course),
        grade: data.grade === undefined || data.grade === null ? null : Number(data.grade),
        created_at: new Date(),
      };
      const res = await this.collection.insertOne(doc);
      recordOp(Date.now() - start);
      return { _id: res.insertedId, ...doc };
    } catch (e) {
      recordOp(Date.now() - start, true);
      throw e;
    }
  }

  async findById(id) {
    const start = Date.now();
    const doc = await this.collection.findOne({ _id: new ObjectId(id) });
    recordOp(Date.now() - start);
    return doc;
  }

  async findAll(options = {}) {
    const limit = Math.max(1, Number(options.limit ?? 10));
    const skip = Math.max(0, Number(options.skip ?? 0));

    const filter = {};
    if (options.group_name) filter.group_name = options.group_name;
    if (options.course) filter.course = Number(options.course);

    const start = Date.now();
    const [data, total] = await Promise.all([
      this.collection.find(filter).sort({ _id: 1 }).skip(skip).limit(limit).toArray(),
      this.collection.countDocuments(filter),
    ]);
    recordOp(Date.now() - start);

    return {
      data,
      pagination: { total, limit, offset: skip, pages: Math.ceil(total / limit) || 1 },
    };
  }

  async update(id, data) {
    this.validate(data, true);
    const start = Date.now();
    const set = {};
    for (const key of ['name', 'group_name', 'course', 'grade']) {
      if (data[key] !== undefined) set[key] = key === 'course' ? Number(data[key]) : data[key];
    }
    const res = await this.collection.updateOne({ _id: new ObjectId(id) }, { $set: set });
    recordOp(Date.now() - start);
    return { matchedCount: res.matchedCount, modifiedCount: res.modifiedCount };
  }

  async delete(id) {
    const start = Date.now();
    const res = await this.collection.deleteOne({ _id: new ObjectId(id) });
    recordOp(Date.now() - start);
    return { deletedCount: res.deletedCount };
  }

  async search(q) {
    if (!q || !q.trim()) return [];
    const start = Date.now();
    const regex = new RegExp(q.trim(), 'i');
    const docs = await this.collection
      .find({ name: regex }, { projection: { name: 1, group_name: 1, grade: 1 } })
      .limit(50)
      .toArray();
    recordOp(Date.now() - start);
    return docs;
  }

  async getStats() {
    const start = Date.now();
    const [summary] = await this.collection.aggregate([
      { $group: { _id: null, total: { $sum: 1 }, avgGrade: { $avg: '$grade' } } },
    ]).toArray();

    const groups = await this.collection.aggregate([
      { $group: { _id: '$group_name', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]).toArray();

    recordOp(Date.now() - start);
    const byGroup = {};
    for (const g of groups) byGroup[g._id] = g.count;

    return {
      total: summary?.total || 0,
      averageGrade: summary?.avgGrade ? Number(summary.avgGrade.toFixed(2)) : 0,
      byGroup,
    };
  }

  async batchCreate(client, items) {
    const session = client.startSession();
    try {
      session.startTransaction();
      const insertedIds = [];
      for (const item of items) {
        const res = await this.collection.insertOne(
          {
            name: item.name,
            group_name: item.group_name,
            course: Number(item.course),
            grade: item.grade == null ? null : Number(item.grade),
            created_at: new Date(),
          },
          { session }
        );
        insertedIds.push(res.insertedId);
      }
      await session.commitTransaction();
      return { inserted: insertedIds.length, ids: insertedIds, transaction: 'committed' };
    } catch (err) {
      await session.abortTransaction();
      throw err;
    } finally {
      await session.endSession();
    }
  }
}

module.exports = StudentDAO;