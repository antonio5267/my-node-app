const { UserModel } = require('../models/user');

class UserService {
  constructor(db) {
    this.model = new UserModel(db);
  }

  async listUsers(options) {
    return this.model.findAll(options);
  }

  async getUser(id) {
    const user = await this.model.findById(id);
    if (!user) {
      const err = new Error('User not found');
      err.status = 404;
      throw err;
    }
    return user;
  }

  async createUser(data) {
    console.log(`[SERVICE] Создание пользователя: ${data.email}`);
    const existing = await this.model.findByEmail(data.email);
    if (existing) {
      const err = new Error('Email already exists');
      err.status = 409;
      throw err;
    }
    const created = await this.model.create(data);
    console.log(`[SERVICE] Email отправлен: ${data.email}`);
    return created;
  }

  async updateUser(id, data) {
    await this.getUser(id);
    if (data.email) {
      const existing = await this.model.findByEmail(data.email);
      if (existing && String(existing._id) !== String(id)) {
        const err = new Error('Email already exists');
        err.status = 409;
        throw err;
      }
      data.email = data.email.toLowerCase();
    }
    await this.model.update(id, data);
    return this.getUser(id);
  }

  async deleteUser(id) {
    await this.getUser(id);
    const res = await this.model.delete(id);
    return { deletedCount: res.deletedCount };
  }

  async searchUsers(q) { return this.model.search(q); }
  async getStats() { return this.model.getStats(); }

  async exportCSV() {
    const { data } = await this.model.findAll({ limit: 10000 });
    const header = 'id,name,email,group_name,age,course\n';
    const rows = data.map((u) => `${u._id},${u.name},${u.email},${u.group_name},${u.age || ''},${u.course || ''}`);
    return header + rows.join('\n');
  }
}

module.exports = { UserService };