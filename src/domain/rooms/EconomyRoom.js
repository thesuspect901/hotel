'use strict';
const Room = require('./Room');

/** Номер категорії «Економ»: мінімальні бонуси, скасування без штрафу — за 3 дні. */
class EconomyRoom extends Room {
  get bonusRate() { return 0.03; }
  get freeCancellationDays() { return 3; }
}
module.exports = EconomyRoom;
