'use strict';
const ReportTemplate = require('./ReportTemplate');
const config = require('../../config');
const { round2 } = require('../../utils/money');

/** Інформація про постійних клієнтів (від N завершених бронювань). */
class RegularClientsReport extends ReportTemplate {
  get type() { return 'regular-clients'; }
  get title() { return 'Постійні клієнти'; }
  get columns() {
    return [
      { key: 'fullName', label: 'Клієнт' },
      { key: 'email', label: 'E-mail' },
      { key: 'phone', label: 'Телефон' },
      { key: 'completedBookings', label: 'Завершених бронювань' },
      { key: 'nights', label: 'Ночей' },
      { key: 'totalSpent', label: 'Сплачено, грн' },
      { key: 'favoriteCategory', label: 'Улюблена категорія' },
      { key: 'lastStay', label: 'Останній виїзд' },
      { key: 'bonusBalance', label: 'Бонуси' },
    ];
  }

  normalizeParams(params) {
    return { minBookings: Number(params.minBookings) || config.business.regularClientMinBookings };
  }

  async fetchData({ minBookings }) {
    return this.db.query(
      `SELECT u.id, u.full_name AS fullName, u.email, u.phone, u.bonus_balance AS bonusBalance,
              COUNT(b.id) AS completedBookings,
              SUM(DATEDIFF(b.check_out, b.check_in)) AS nights,
              SUM(b.total_price) AS totalSpent,
              MAX(b.check_out) AS lastStay,
              (SELECT c.name FROM bookings b2
                 JOIN rooms r ON r.id = b2.room_id
                 JOIN room_categories c ON c.id = r.category_id
                WHERE b2.user_id = u.id AND b2.status = 'completed'
                GROUP BY c.id, c.name ORDER BY COUNT(*) DESC LIMIT 1) AS favoriteCategory
         FROM users u
         JOIN bookings b ON b.user_id = u.id AND b.status = 'completed'
        WHERE u.role = 'client'
        GROUP BY u.id
       HAVING completedBookings >= ?
        ORDER BY totalSpent DESC`,
      [minBookings],
    );
  }

  process(rows) {
    return rows.map((r) => ({
      ...r,
      completedBookings: Number(r.completedBookings),
      nights: Number(r.nights),
      totalSpent: round2(r.totalSpent),
    }));
  }

  summarize(rows) {
    return {
      regularClients: rows.length,
      totalSpent: round2(rows.reduce((s, r) => s + r.totalSpent, 0)),
      averageSpent: rows.length ? round2(rows.reduce((s, r) => s + r.totalSpent, 0) / rows.length) : 0,
    };
  }

  chart(rows) {
    const top = rows.slice(0, 8);
    return { kind: 'hbar', unit: 'грн', labels: top.map((r) => r.fullName), values: top.map((r) => r.totalSpent) };
  }
}

module.exports = RegularClientsReport;
