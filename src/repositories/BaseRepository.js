'use strict';

/**
 * Базовий репозиторій (патерн Repository + DIP):
 * інкапсулює доступ до БД; сервіси залежать від репозиторіїв, а не від SQL.
 * Кожен метод може приймати tx — виконавця запитів у межах транзакції.
 */
class BaseRepository {
  constructor(db) { this.db = db; }
  q(tx) { return tx || this.db; }
}

module.exports = BaseRepository;
