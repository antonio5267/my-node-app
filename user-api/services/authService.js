const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { UserModel } = require('../models/user');

const SECRET = process.env.JWT_SECRET || 'super_secret_lab24_key';
const ACCESS_EXPIRES = process.env.JWT_ACCESS_EXPIRES || '15m';
const REFRESH_EXPIRES = process.env.JWT_REFRESH_EXPIRES || '7d';

class AuthService {
  constructor(db) {
    this.model = new UserModel(db);
  }

  signTokens(user) {
    const payload = { userId: String(user._id), email: user.email, role: user.role || 'user' };
    const accessToken = jwt.sign(payload, SECRET, { expiresIn: ACCESS_EXPIRES });
    const refreshToken = jwt.sign(payload, SECRET, { expiresIn: REFRESH_EXPIRES });
    return { accessToken, refreshToken, expiresIn: 900 };
  }

  async register(data) {
    console.log(`[AUTH] Регистрация: ${data.email}`);
    const existing = await this.model.findByEmail(data.email);
    if (existing) {
      const err = new Error('Email already exists');
      err.status = 409;
      throw err;
    }
    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await this.model.create({
      name: data.name,
      email: data.email,
      group_name: data.group_name,
      age: data.age,
      course: data.course,
      role: data.role || 'user',
      passwordHash,
    });
    const tokens = this.signTokens(user);
    return {
      data: { userId: user._id, email: user.email, name: user.name, role: user.role },
      ...tokens,
    };
  }

  async login(email, password) {
    console.log(`[AUTH] Попытка входа: ${email}`);
    const user = await this.model.findByEmail(email);
    if (!user || !user.passwordHash) {
      console.log(`[AUTH] Неверные учётные данные: ${email}`);
      const err = new Error('Invalid credentials');
      err.status = 401;
      throw err;
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      console.log(`[AUTH] Неверный пароль: ${email}`);
      const err = new Error('Invalid credentials');
      err.status = 401;
      throw err;
    }
    console.log(`[AUTH] Успешный вход: ${email}`);
    const tokens = this.signTokens(user);
    return { ...tokens, data: { userId: user._id, email: user.email, role: user.role } };
  }

  async refresh(refreshToken) {
    try {
      const decoded = jwt.verify(refreshToken, SECRET);
      const user = await this.model.findById(decoded.userId);
      if (!user) throw new Error('User not found');
      return this.signTokens(user);
    } catch (e) {
      const err = new Error('Invalid refresh token');
      err.status = 401;
      throw err;
    }
  }
}

module.exports = { AuthService };