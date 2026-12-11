'use strict';
const BaseRepository = require('./BaseRepository');

const SIGN = { earn: 1, refund: 1, spend: -1, revert: -1 };

class BonusRepository extends BaseRepository {
  /** Додати операцію з бонусами та оновити баланс користувача. */
  async add(userId, bookingId, amount, type, description, tx) {
    const delta = SIGN[type] * Math.abs(amount);
    await this.q(tx).query(
      'INSERT INTO bonus_transactions (user_id, booking_id, amount, type, description) VALUES (?, ?, ?, ?, ?)',
      [userId, bookingId, delta, type, description]);
    await this.q(tx).query('UPDATE users SET bonus_balance = GREATEST(0, bonus_balance + ?) WHERE id = ?', [delta, userId]);
  }

  setBookingEarned(bookingId, points, tx) {
    return this.q(tx).query('UPDATE bookings SET bonus_earned = ? WHERE id = ?', [points, bookingId]);
  }

  history(userId) {
    return this.db.query(
      'SELECT id, booking_id, amount, type, description, created_at FROM bonus_transactions WHERE user_id = ? ORDER BY created_at DESC, id DESC',
      [userId]);
  }
}

module.exports = BonusRepository;
