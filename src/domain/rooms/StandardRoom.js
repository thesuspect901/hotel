'use strict';
const Room = require('./Room');

/** Номер категорії «Стандарт»: 5% бонусів, скасування без штрафу — за 2 дні. */
class StandardRoom extends Room {
  get bonusRate() { return 0.05; }
  get freeCancellationDays() { return 2; }
}
module.exports = StandardRoom;
