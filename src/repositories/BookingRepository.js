'use strict';
const BaseRepository = require('./BaseRepository');
const Booking = require('../domain/booking/Booking');

const SELECT = `
  SELECT b.*, r.number AS room_number, r.title AS room_title, r.image_url AS room_image,
         c.code AS category_code, c.name AS category_name,
         u.full_name AS client_name, u.email AS client_email, u.phone AS client_phone
    FROM bookings b
    JOIN rooms r ON r.id = b.room_id
    JOIN room_categories c ON c.id = r.category_id
    JOIN users u ON u.id = b.user_id`;

class BookingRepository extends BaseRepository {
  async #withServices(rows, tx) {
    if (!rows.length) return [];
    const services = await this.q(tx).query(
      `SELECT bs.booking_id, s.id, s.code, s.kind, s.name, bs.price
         FROM booking_services bs JOIN services s ON s.id = bs.service_id
        WHERE bs.booking_id IN (?)`, [rows.map((r) => r.id)]);
    return rows.map((r) => new Booking({ ...r, services: services.filter((s) => s.booking_id === r.id) }));
  }

  async create(draft, tx) {
    const res = await this.q(tx).query(
      `INSERT INTO bookings (user_id, room_id, check_in, check_out, guests, status, pricing_strategy,
                             room_cost, services_cost, discount, bonus_used, total_price, comment)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [draft.userId, draft.roomId, draft.checkIn, draft.checkOut, draft.guests, draft.status || 'pending',
        draft.pricingStrategy, draft.roomCost, draft.servicesCost, draft.discount, draft.bonusUsed,
        draft.totalPrice, draft.comment]);
    const id = res.insertId;
    await this.replaceServices(id, draft.services, tx);
    return id;
  }

  async replaceServices(bookingId, items, tx) {
    await this.q(tx).query('DELETE FROM booking_services WHERE booking_id = ?', [bookingId]);
    if (items?.length) {
      await this.q(tx).query('INSERT INTO booking_services (booking_id, service_id, price) VALUES ?',
        [items.map((s) => [bookingId, s.serviceId, s.price])]);
    }
  }

  async findById(id, tx) {
    const rows = await this.q(tx).query(`${SELECT} WHERE b.id = ?`, [id]);
    return (await this.#withServices(rows, tx))[0] || null;
  }

  async findByUser(userId) {
    const rows = await this.db.query(`${SELECT} WHERE b.user_id = ? ORDER BY b.check_in DESC`, [userId]);
    return this.#withServices(rows);
  }

  /** Список для адміністратора з фільтрами. */
  async findAll({ status, from, to, search } = {}) {
    const where = [];
    const params = [];
    if (status) { where.push('b.status = ?'); params.push(status); }
    if (from) { where.push('b.check_out >= ?'); params.push(from); }
    if (to) { where.push('b.check_in <= ?'); params.push(to); }
    if (search) {
      where.push('(u.full_name LIKE ? OR u.email LIKE ? OR r.number LIKE ? OR b.id = ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, Number(search) || 0);
    }
    const rows = await this.db.query(
      `${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY b.check_in DESC LIMIT 500`, params);
    return this.#withServices(rows);
  }

  updateStatus(id, status, tx) {
    return this.q(tx).query('UPDATE bookings SET status = ? WHERE id = ?', [status, id]);
  }

  /** Оновлення дат і сум (продовження бронювання). */
  updateStay(id, d, tx) {
    return this.q(tx).query(
      `UPDATE bookings SET check_out = ?, room_cost = ?, services_cost = ?, discount = ?,
              pricing_strategy = ?, total_price = ? WHERE id = ?`,
      [d.checkOut, d.roomCost, d.servicesCost, d.discount, d.pricingStrategy, d.totalPrice, id]);
  }

  /** Короткі показники для дашборду адміністратора. */
  async dashboardStats(today) {
    const [row] = await this.db.query(
      `SELECT
         (SELECT COUNT(*) FROM rooms WHERE is_active = 1) AS rooms,
         (SELECT COUNT(DISTINCT room_id) FROM bookings
           WHERE status IN ('pending','confirmed','checked_in') AND check_in <= ? AND check_out > ?) AS occupiedToday,
         (SELECT COUNT(*) FROM bookings WHERE status = 'pending') AS pending,
         (SELECT COUNT(*) FROM bookings WHERE status = 'confirmed' AND check_in = ?) AS arrivalsToday,
         (SELECT COUNT(*) FROM bookings WHERE status = 'checked_in' AND check_out = ?) AS departuresToday,
         (SELECT COALESCE(SUM(total_price), 0) FROM bookings
           WHERE status <> 'cancelled' AND DATE_FORMAT(check_in, '%Y-%m') = DATE_FORMAT(?, '%Y-%m')) AS revenueMonth,
         (SELECT COUNT(*) FROM users WHERE role = 'client') AS clients`,
      [today, today, today, today, today]);
    return row;
  }
}

module.exports = BookingRepository;
