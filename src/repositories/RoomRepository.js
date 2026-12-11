'use strict';
const BaseRepository = require('./BaseRepository');
const RoomFactory = require('../domain/rooms/RoomFactory');
const Booking = require('../domain/booking/Booking');

const BASE_SELECT = `
  SELECT r.*, c.code AS category_code, c.name AS category_name
    FROM rooms r JOIN room_categories c ON c.id = r.category_id`;

/** Репозиторій номерів. Повертає доменні об'єкти, створені через RoomFactory. */
class RoomRepository extends BaseRepository {
  async #attachAmenities(rows) {
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const links = await this.db.query(
      `SELECT ra.room_id, a.id, a.code, a.name, a.icon
         FROM room_amenities ra JOIN amenities a ON a.id = ra.amenity_id
        WHERE ra.room_id IN (?) ORDER BY a.name`, [ids]);
    return rows.map((row) => RoomFactory.create({
      ...row,
      amenities: links.filter((l) => l.room_id === row.id)
        .map(({ id, code, name, icon }) => ({ id, code, name, icon })),
    }));
  }

  /**
   * Пошук номерів з фільтрами каталогу.
   * @param {{category?:string, minPrice?:number, maxPrice?:number, guests?:number,
   *          amenities?:string[], checkIn?:string, checkOut?:string, sort?:string, includeInactive?:boolean}} f
   */
  async search(f = {}) {
    const where = [];
    const params = [];
    if (!f.includeInactive) where.push('r.is_active = 1');
    if (f.category) { where.push('c.code = ?'); params.push(f.category); }
    if (f.minPrice) { where.push('r.price_per_night >= ?'); params.push(Number(f.minPrice)); }
    if (f.maxPrice) { where.push('r.price_per_night <= ?'); params.push(Number(f.maxPrice)); }
    if (f.guests) { where.push('r.capacity >= ?'); params.push(Number(f.guests)); }
    if (f.amenities?.length) {
      // номер повинен мати ВСІ обрані зручності
      where.push(`r.id IN (SELECT ra.room_id FROM room_amenities ra JOIN amenities a ON a.id = ra.amenity_id
                   WHERE a.code IN (?) GROUP BY ra.room_id HAVING COUNT(DISTINCT a.code) = ?)`);
      params.push(f.amenities, f.amenities.length);
    }
    if (f.checkIn && f.checkOut) {
      where.push(`NOT EXISTS (SELECT 1 FROM bookings b WHERE b.room_id = r.id
                   AND b.status IN (?) AND b.check_in < ? AND b.check_out > ?)`);
      params.push(Booking.ACTIVE_STATUSES, f.checkOut, f.checkIn);
    }
    const order = {
      price_asc: 'r.price_per_night ASC',
      price_desc: 'r.price_per_night DESC',
      capacity: 'r.capacity DESC, r.price_per_night ASC',
    }[f.sort] || "FIELD(c.code, 'economy', 'standard', 'luxury'), r.number";

    const sql = `${BASE_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ${order}`;
    return this.#attachAmenities(await this.db.query(sql, params));
  }

  async findById(id) {
    const rows = await this.db.query(`${BASE_SELECT} WHERE r.id = ?`, [id]);
    return (await this.#attachAmenities(rows))[0] || null;
  }

  /** Перевірка, що номер вільний на [checkIn, checkOut) (опційно — крім заданого бронювання). */
  async isAvailable(roomId, checkIn, checkOut, excludeBookingId = null, tx) {
    const rows = await this.q(tx).query(
      `SELECT COUNT(*) AS cnt FROM bookings
        WHERE room_id = ? AND status IN (?) AND check_in < ? AND check_out > ? AND id <> ?
        FOR UPDATE`,
      [roomId, Booking.ACTIVE_STATUSES, checkOut, checkIn, excludeBookingId || 0]);
    return Number(rows[0].cnt) === 0;
  }

  /** Зайняті інтервали номера (для календаря на сторінці номера). */
  busyRanges(roomId) {
    return this.db.query(
      `SELECT check_in, check_out FROM bookings
        WHERE room_id = ? AND status IN (?) AND check_out >= CURDATE() ORDER BY check_in`,
      [roomId, Booking.ACTIVE_STATUSES]);
  }

  async create(data) {
    const res = await this.db.query(
      `INSERT INTO rooms (number, category_id, title, description, price_per_night, capacity, floor, area_m2, image_url, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [data.number, data.categoryId, data.title, data.description, data.pricePerNight,
        data.capacity, data.floor, data.areaM2 || null, data.imageUrl || null, data.isActive === false ? 0 : 1]);
    await this.setAmenities(res.insertId, data.amenityIds || []);
    return this.findById(res.insertId);
  }

  async update(id, data) {
    await this.db.query(
      `UPDATE rooms SET number = ?, category_id = ?, title = ?, description = ?, price_per_night = ?,
              capacity = ?, floor = ?, area_m2 = ?, image_url = ?, is_active = ? WHERE id = ?`,
      [data.number, data.categoryId, data.title, data.description, data.pricePerNight,
        data.capacity, data.floor, data.areaM2 || null, data.imageUrl || null, data.isActive === false ? 0 : 1, id]);
    if (Array.isArray(data.amenityIds)) await this.setAmenities(id, data.amenityIds);
    return this.findById(id);
  }

  async setAmenities(roomId, amenityIds) {
    await this.db.query('DELETE FROM room_amenities WHERE room_id = ?', [roomId]);
    if (amenityIds.length) {
      await this.db.query('INSERT INTO room_amenities (room_id, amenity_id) VALUES ?',
        [amenityIds.map((a) => [roomId, Number(a)])]);
    }
  }

  async hasBookings(id) {
    const rows = await this.db.query('SELECT COUNT(*) AS cnt FROM bookings WHERE room_id = ?', [id]);
    return Number(rows[0].cnt) > 0;
  }

  async remove(id) { await this.db.query('DELETE FROM rooms WHERE id = ?', [id]); }
}

module.exports = RoomRepository;
