'use strict';
const BaseRepository = require('./BaseRepository');

class AmenityRepository extends BaseRepository {
  findAll() { return this.db.query('SELECT * FROM amenities ORDER BY name'); }

  async create({ code, name, icon }) {
    const res = await this.db.query('INSERT INTO amenities (code, name, icon) VALUES (?, ?, ?)', [code, name, icon || null]);
    return (await this.db.query('SELECT * FROM amenities WHERE id = ?', [res.insertId]))[0];
  }

  async remove(id) { await this.db.query('DELETE FROM amenities WHERE id = ?', [id]); }
}

module.exports = AmenityRepository;
