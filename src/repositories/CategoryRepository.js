'use strict';
const BaseRepository = require('./BaseRepository');

class CategoryRepository extends BaseRepository {
  findAll() {
    return this.db.query(
      `SELECT c.*, COUNT(r.id) AS rooms, MIN(r.price_per_night) AS min_price
         FROM room_categories c LEFT JOIN rooms r ON r.category_id = c.id AND r.is_active = 1
        GROUP BY c.id ORDER BY min_price`);
  }

  async findById(id) {
    const rows = await this.db.query('SELECT * FROM room_categories WHERE id = ?', [id]);
    return rows[0] || null;
  }

  async update(id, { name, description }) {
    await this.db.query('UPDATE room_categories SET name = ?, description = ? WHERE id = ?', [name, description, id]);
    return this.findById(id);
  }
}

module.exports = CategoryRepository;
