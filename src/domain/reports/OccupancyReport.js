'use strict';
const ReportTemplate = require('./ReportTemplate');
const { nightsBetween, addDays } = require('../../utils/dates');

/** Завантаженість номерів за період: зайняті ночі / доступні ночі. */
class OccupancyReport extends ReportTemplate {
  get type() { return 'occupancy'; }
  get title() { return 'Завантаженість номерів'; }
  get columns() {
    return [
      { key: 'number', label: 'Номер' },
      { key: 'categoryName', label: 'Категорія' },
      { key: 'bookings', label: 'Бронювань' },
      { key: 'bookedNights', label: 'Зайнято ночей' },
      { key: 'totalNights', label: 'Усього ночей' },
      { key: 'occupancy', label: 'Завантаженість, %' },
    ];
  }

  async fetchData({ from, to }) {
    // to — включно, тому верхня межа інтервалу = to + 1 день
    const end = addDays(to, 1);
    return this.db.query(
      `SELECT r.id, r.number, c.code AS category, c.name AS categoryName,
              COUNT(b.id) AS bookings,
              COALESCE(SUM(GREATEST(0, DATEDIFF(LEAST(b.check_out, ?), GREATEST(b.check_in, ?)))), 0) AS bookedNights
         FROM rooms r
         JOIN room_categories c ON c.id = r.category_id
         LEFT JOIN bookings b ON b.room_id = r.id
              AND b.status <> 'cancelled' AND b.check_in < ? AND b.check_out > ?
        WHERE r.is_active = 1
        GROUP BY r.id, r.number, c.code, c.name
        ORDER BY r.number`,
      [end, from, end, from],
    );
  }

  process(rows, { from, to }) {
    const totalNights = nightsBetween(from, to) + 1;
    return rows.map((r) => ({
      ...r,
      bookings: Number(r.bookings),
      bookedNights: Number(r.bookedNights),
      totalNights,
      occupancy: Math.round((Number(r.bookedNights) / totalNights) * 1000) / 10,
    }));
  }

  summarize(rows) {
    const booked = rows.reduce((s, r) => s + r.bookedNights, 0);
    const total = rows.reduce((s, r) => s + r.totalNights, 0);
    const byCategory = {};
    for (const r of rows) {
      const c = (byCategory[r.categoryName] ||= { booked: 0, total: 0 });
      c.booked += r.bookedNights;
      c.total += r.totalNights;
    }
    return {
      rooms: rows.length,
      bookedNights: booked,
      overallOccupancy: total ? Math.round((booked / total) * 1000) / 10 : 0,
      byCategory: Object.fromEntries(Object.entries(byCategory)
        .map(([k, v]) => [k, Math.round((v.booked / v.total) * 1000) / 10])),
    };
  }

  chart(rows) {
    return {
      kind: 'bar',
      unit: '%',
      max: 100,
      labels: rows.map((r) => `№${r.number}`),
      values: rows.map((r) => r.occupancy),
    };
  }
}

module.exports = OccupancyReport;
