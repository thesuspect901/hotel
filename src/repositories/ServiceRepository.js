'use strict';
const BaseRepository = require('./BaseRepository');

class ServiceRepository extends BaseRepository {
  findAll({ activeOnly = true } = {}) {
    return this.db.query(`SELECT * FROM services ${activeOnly ? 'WHERE is_active = 1' : ''} ORDER BY kind, name`);
  }

  async findByIds(ids) {
    if (!ids?.length) return [];
    return this.db.query("SELECT * FROM services WHERE is_active = 1 AND id IN (?) ORDER BY FIELD(kind, 'meal', 'transfer', 'spa', 'other')", [ids]);
  }

  async findById(id) {
    return (await this.db.query('SELECT * FROM services WHERE id = ?', [id]))[0] || null;
  }

  async create(d) {
    const res = await this.db.query(
      'INSERT INTO services (code, kind, name, description, price, pricing_type, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [d.code, d.kind, d.name, d.description, d.price, d.pricingType, d.isActive === false ? 0 : 1]);
    return this.findById(res.insertId);
  }

  async update(id, d) {
    await this.db.query(
      'UPDATE services SET code = ?, kind = ?, name = ?, description = ?, price = ?, pricing_type = ?, is_active = ? WHERE id = ?',
      [d.code, d.kind, d.name, d.description, d.price, d.pricingType, d.isActive === false ? 0 : 1, id]);
    return this.findById(id);
  }
}

module.exports = ServiceRepository;
