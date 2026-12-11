'use strict';
try { require('dotenv').config(); } catch { /* dotenv не обов'язковий для тестів */ }

/** Централізована конфігурація застосунку (зчитується з .env). */
module.exports = Object.freeze({
  port: Number(process.env.PORT) || 3000,
  jwt: {
    secret: process.env.JWT_SECRET || 'dev_secret_change_me',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'hotel_db',
  },
  business: {
    maxBonusShare: 0.3,        // бонусами можна оплатити до 30% вартості
    regularClientMinBookings: 3, // постійний клієнт — від 3 завершених бронювань
  },
});
