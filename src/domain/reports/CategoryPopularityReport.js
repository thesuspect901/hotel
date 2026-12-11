'use strict';
const ReportTemplate = require('./ReportTemplate');
const { round2 } = require('../../utils/money');

/** Популярність категорій номерів за період (за датою заїзду). */
class CategoryPopularityReport extends ReportTemplate {
  get type() { return 'categories'; }
  get title() { return 'Популярність категорій номерів'; }
  get columns() {
    return [
      { key: 'categoryName', label: 'Категорія' },
      { key: 'rooms', label: 'Номерів' },
      { key: 'bookings', label: 'Бронювань' },
      { key: 'nights', label: 'Ночей' },
      { key: 'revenue', label: 'Дохід, грн' },
      { key: 'averageCheck', label: 'Середній чек, грн' },
      { key: 'share', label: 'Частка бронювань, %' },
    ];
  }

  normalizeParams(params) {
    const year = new Date().getFullYear();
    return { from: params.from || `${year}-01-01`, to: params.to || `${year}-12-31` };
  }

  async fetchData({ from, to }) {
    return this.db.query(
      `SELECT c.code AS category, c.name AS categoryName,
              (SELECT COUNT(*) FROM rooms r2 WHERE r2.category_id = c.id AND r2.is_active = 1) AS rooms,
              COUNT(b.id) AS bookings,
              COALESCE(SUM(DATEDIFF(b.check_out, b.check_in)), 0) AS nights,
              COALESCE(SUM(b.total_price), 0) AS revenue
         FROM room_categories c
         LEFT JOIN rooms r ON r.category_id = c.id
         LEFT JOIN bookings b ON b.room_id = r.id AND b.status <> 'cancelled'
              AND b.check_in BETWEEN ? AND ?
        GROUP BY c.id, c.code, c.name
        ORDER BY bookings DESC`,
      [from, to],
    );
  }

  process(rows) {
    const totalBookings = rows.reduce((s, r) => s + Number(r.bookings), 0) || 1;
    return rows.map((r) => ({
      ...r,
      rooms: Number(r.rooms),
      bookings: Number(r.bookings),
      nights: Number(r.nights),
      revenue: round2(r.revenue),
      averageCheck: Number(r.bookings) ? round2(r.revenue / r.bookings) : 0,
      share: Math.round((Number(r.bookings) / totalBookings) * 1000) / 10,
    }));
  }

  summarize(rows) {
    const top = rows[0];
    return {
      mostPopular: top?.bookings ? top.categoryName : '—',
      totalBookings: rows.reduce((s, r) => s + r.bookings, 0),
      totalRevenue: round2(rows.reduce((s, r) => s + r.revenue, 0)),
    };
  }

  chart(rows) {
    return { kind: 'pie', unit: '%', labels: rows.map((r) => r.categoryName), values: rows.map((r) => r.share) };
  }
}

module.exports = CategoryPopularityReport;
