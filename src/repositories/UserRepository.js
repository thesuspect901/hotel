'use strict';
const BaseRepository = require('./BaseRepository');

const PUBLIC_FIELDS = 'id, full_name, email, phone, role, bonus_balance, created_at';

class UserRepository extends BaseRepository {
  async findByEmail(email) {
    const rows = await this.db.query('SELECT * FROM users WHERE email = ?', [email]);
    return rows[0] || null;
  }

  async findById(id, tx) {
    const rows = await this.q(tx).query(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ?`, [id]);
    return rows[0] || null;
  }

  async create({ fullName, email, phone, passwordHash, role = 'client' }) {
    const res = await this.db.query(
      'INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      [fullName, email, phone || null, passwordHash, role],
    );
    return this.findById(res.insertId);
  }

  async updateProfile(id, { fullName, phone }) {
    await this.db.query('UPDATE users SET full_name = ?, phone = ? WHERE id = ?', [fullName, phone || null, id]);
    return this.findById(id);
  }

  async countCompletedBookings(userId) {
    const rows = await this.db.query(
      "SELECT COUNT(*) AS cnt FROM bookings WHERE user_id = ? AND status = 'completed'", [userId]);
    return Number(rows[0].cnt);
  }

  async listClients() {
    return this.db.query(
      `SELECT u.id, u.full_name, u.email, u.phone, u.bonus_balance, u.created_at,
              COUNT(b.id) AS bookings,
              SUM(b.status = 'completed') AS completed,
              COALESCE(SUM(CASE WHEN b.status <> 'cancelled' THEN b.total_price END), 0) AS total_spent
         FROM users u LEFT JOIN bookings b ON b.user_id = u.id
        WHERE u.role = 'client'
        GROUP BY u.id ORDER BY total_spent DESC, u.full_name`);
  }
}

module.exports = UserRepository;
