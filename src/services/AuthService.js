'use strict';
const jwt = require('jsonwebtoken');
const config = require('../config');
const HttpError = require('../utils/HttpError');
const { hashPassword, verifyPassword } = require('../utils/password');

class AuthService {
  constructor({ userRepository }) {
    this.users = userRepository;
  }

  #issueToken(user) {
    return jwt.sign({ id: user.id, role: user.role, email: user.email }, config.jwt.secret,
      { expiresIn: config.jwt.expiresIn });
  }

  async register({ fullName, email, phone, password }) {
    const normalized = String(email).trim().toLowerCase();
    if (await this.users.findByEmail(normalized)) throw HttpError.conflict('Користувач з таким e-mail вже існує');
    const user = await this.users.create({
      fullName: fullName.trim(), email: normalized, phone, passwordHash: hashPassword(password),
    });
    return { token: this.#issueToken(user), user };
  }

  async login({ email, password }) {
    const user = await this.users.findByEmail(String(email).trim().toLowerCase());
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw HttpError.unauthorized('Невірний e-mail або пароль');
    }
    const { password_hash: _omit, ...safe } = user;
    return { token: this.#issueToken(safe), user: safe };
  }

  verifyToken(token) {
    try {
      return jwt.verify(token, config.jwt.secret);
    } catch {
      throw HttpError.unauthorized('Сесія недійсна або завершилась — увійдіть знову');
    }
  }
}

module.exports = AuthService;
