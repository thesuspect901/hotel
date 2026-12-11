'use strict';
const Room = require('./Room');

/** Номер категорії «Люкс»: 7% бонусів, сніданки та трансфер включено, скасування без штрафу — за 1 день. */
class LuxuryRoom extends Room {
  get bonusRate() { return 0.07; }
  get freeCancellationDays() { return 1; }
  get includedServiceKinds() { return ['meal', 'transfer']; }
}
module.exports = LuxuryRoom;
