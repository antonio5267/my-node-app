const { ObjectId } = require('mongodb');

class UserModel {
  constructor(db) {
    this.collection = db.collection('users');
  }

  async findAll(options = {}) {
    const { filter = {}, sort = { created_at: -1 }, limit = 10, skip = 0 } = options;
    const [data, total] = await Promise.all([
      this.collection.find(filter, { projection: { passwordHash: 0 } }).sort(sort).skip(skip).limit(limit).toArray(),
      this.collection.countDocuments(filter),
    ]);
    return { data, total };
  }

  async findById(id) {
    return this.collection.findOne({ _id: new ObjectId(id) }, { projection: { passwordHash: 0 } });
  }

  async findByEmail(email) {
    return this.collection.findOne({ email: email.toLowerCase() });
  }

  async create(data) {
    const doc = {
      name: data.name,
      email: data.email.toLowerCase(),
      group_name: data.group_name,
      age: data.age ?? null,
      course: data.course ?? null,
      role: data.role || 'user',
      passwordHash: data.passwordHash || null,
      created_at: new Date(),
      updated_at: new Date(),
    };
    const res = await this.collection.insertOne(doc);
    return { _id: res.insertedId, ...doc, passwordHash: undefined };
  }

  async update(id, data) {
    const set = { ...data, updated_at: new Date() };
    delete set._id;
    delete set.passwordHash;
    const res = await this.collection.updateOne({ _id: new ObjectId(id) }, { $set: set });
    return res;
  }

  async delete(id) {
    return this.collection.deleteOne({ _id: new ObjectId(id) });
  }

  async search(query) {
    if (!query || !query.trim()) return [];
    const regex = new RegExp(query.trim(), 'i');
    return this.collection.find(
      { $or: [{ name: regex }, { email: regex }] },
      { projection: { name: 1, email: 1, group_name: 1, age: 1, course: 1 } }
    ).limit(50).toArray();
  }

  async getStats() {
    const [summary] = await this.collection.aggregate([
      { $group: { _id: null, total: { $sum: 1 }, averageAge: { $avg: '$age' } } },
    ]).toArray();

    const byGroupArr = await this.collection.aggregate([
      { $group: { _id: '$group_name', count: { $sum: 1 } } },
    ]).toArray();

    const byCourseArr = await this.collection.aggregate([
      { $match: { course: { $ne: null } } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]).toArray();

    const byGroup = {};
    byGroupArr.forEach((g) => { if (g._id) byGroup[g._id] = g.count; });
    const byCourse = {};
    byCourseArr.forEach((c) => { byCourse[String(c._id)] = c.count; });

    return {
      total: summary?.total || 0,
      averageAge: summary?.averageAge ? Number(summary.averageAge.toFixed(1)) : 0,
      byGroup,
      byCourse,
    };
  }
}

module.exports = { UserModel };