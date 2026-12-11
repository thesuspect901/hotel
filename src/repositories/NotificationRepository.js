'use strict';
const BaseRepository = require('./BaseRepository');

class NotificationRepository extends BaseRepository {
  create(userId, message) {
    return this.db.query('INSERT INTO notifications (user_id, message) VALUES (?, ?)', [userId, message]);
  }

  findByUser(userId) {
    return this.db.query('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 50', [userId]);
  }

  markAllRead(userId) {
    return this.db.query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [userId]);
  }
}

module.exports = NotificationRepository;
