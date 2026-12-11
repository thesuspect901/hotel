'use strict';
const ReportTemplate = require('./ReportTemplate');
const { today } = require('../../utils/dates');
const { round2 } = require('../../utils/money');

const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень',
  'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];

/** Фінансові показники: дохід по місяцях (за датою заїзду) за рік. */
class RevenueReport extends ReportTemplate {
  get type() { return 'revenue'; }
  get title() { return 'Дохід по місяцях'; }
  get columns() {
    return [
      { key: 'monthName', label: 'Місяць' },
      { key: 'bookings', label: 'Бронювань' },
      { key: 'nights', label: 'Ночей' },
      { key: 'roomRevenue', label: 'Проживання, грн' },
      { key: 'servicesRevenue', label: 'Послуги, грн' },
      { key: 'bonusPaid', label: 'Оплачено бонусами' },
      { key: 'revenue', label: 'Дохід, грн' },
    ];
  }

  normalizeParams(params) {
    return { year: Number(params.year) || Number(today().slice(0, 4)) };
  }

  async fetchData({ year }) {
    return this.db.query(
      `SELECT MONTH(check_in) AS month,
              COUNT(*) AS bookings,
              SUM(DATEDIFF(check_out, check_in)) AS nights,
              SUM(room_cost - discount) AS roomRevenue,
              SUM(services_cost) AS servicesRevenue,
              SUM(bonus_used) AS bonusPaid,
              SUM(total_price) AS revenue
         FROM bookings
        WHERE status <> 'cancelled' AND YEAR(check_in) = ?
        GROUP BY MONTH(check_in)`,
      [year],
    );
  }

  /** Заповнюємо всі 12 місяців (навіть без бронювань). */
  process(rows) {
    const byMonth = new Map(rows.map((r) => [Number(r.month), r]));
    return MONTHS.map((name, i) => {
      const r = byMonth.get(i + 1) || {};
      return {
        month: i + 1,
        monthName: name,
        bookings: Number(r.bookings || 0),
        nights: Number(r.nights || 0),
        roomRevenue: round2(r.roomRevenue || 0),
        servicesRevenue: round2(r.servicesRevenue || 0),
        bonusPaid: Number(r.bonusPaid || 0),
        revenue: round2(r.revenue || 0),
      };
    });
  }

  summarize(rows) {
    const total = round2(rows.reduce((s, r) => s + r.revenue, 0));
    const best = rows.reduce((a, b) => (b.revenue > a.revenue ? b : a), rows[0]);
    const bookings = rows.reduce((s, r) => s + r.bookings, 0);
    return {
      totalRevenue: total,
      servicesRevenue: round2(rows.reduce((s, r) => s + r.servicesRevenue, 0)),
      bookings,
      averageCheck: bookings ? round2(total / bookings) : 0,
      bestMonth: best?.revenue ? best.monthName : '—',
    };
  }

  chart(rows) {
    return { kind: 'bar', unit: 'грн', labels: rows.map((r) => r.monthName.slice(0, 3)), values: rows.map((r) => r.revenue) };
  }
}

module.exports = RevenueReport;
