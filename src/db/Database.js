'use strict';
const mysql = require('mysql2/promise');
const config = require('../config');

/**
 * GoF: Singleton.
 * Єдиний на весь застосунок пул з'єднань з MySQL.
 * Конструктор захищено — екземпляр отримується лише через Database.getInstance().
 */
class Database {
  static #instance = null;
  static #creating = false;

  constructor() {
    if (!Database.#creating) {
      throw new Error('Use Database.getInstance() instead of new Database()');
    }
    this.pool = mysql.createPool({
      ...config.db,
      waitForConnections: true,
      connectionLimit: 10,
      dateStrings: true,      // DATE повертається як 'YYYY-MM-DD'
      decimalNumbers: true,   // DECIMAL -> number
    });
  }

  static getInstance() {
    if (!Database.#instance) {
      Database.#creating = true;
      Database.#instance = new Database();
      Database.#creating = false;
    }
    return Database.#instance;
  }

  /** Виконати запит і повернути рядки. */
  async query(sql, params = []) {
    const [rows] = await this.pool.query(sql, params);
    return rows;
  }

  /** Виконати функцію в межах транзакції. Колбек отримує з'єднання з методом query. */
  async transaction(work) {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const tx = {
        query: async (sql, params = []) => (await conn.query(sql, params))[0],
      };
      const result = await work(tx);
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async close() {
    await this.pool.end();
    Database.#instance = null;
  }
}

module.exports = Database;
