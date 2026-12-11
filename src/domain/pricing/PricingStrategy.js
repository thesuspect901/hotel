'use strict';
const { eachNight, nightsBetween } = require('../../utils/dates');
const { round2 } = require('../../utils/money');

/**
 * GoF: Strategy (абстрактна стратегія).
 * Розраховує вартість проживання в номері залежно від терміну перебування.
 * Спільна частина — тариф за кожну ніч з урахуванням сезону та вихідних;
 * конкретні стратегії визначають знижку (метод discountRate).
 */
class PricingStrategy {
  get name() { throw new Error('not implemented'); }
  get label() { throw new Error('not implemented'); }

  /** Коефіцієнт для конкретної ночі: високий сезон +20%, ніч пт/сб +10%. */
  nightCoefficient(date) {
    const m = date.getUTCMonth() + 1;
    const d = date.getUTCDate();
    const dow = date.getUTCDay(); // 5 = пт, 6 = сб
    let k = 1;
    const highSeason = (m >= 6 && m <= 8) || (m === 12 && d >= 24) || (m === 1 && d <= 7);
    if (highSeason) k += 0.2;
    if (dow === 5 || dow === 6) k += 0.1;
    return k;
  }

  /** Знижка у частках (0..1) — перевизначається конкретними стратегіями. */
  discountRate(/* nights */) { return 0; }

  /**
   * @param {import('../rooms/Room')} room
   * @returns {{strategy:string,label:string,nights:number,roomCost:number,discount:number,nightly:Array}}
   */
  calculate(room, checkIn, checkOut) {
    const nights = nightsBetween(checkIn, checkOut);
    const nightly = eachNight(checkIn, checkOut).map((date) => ({
      date: date.toISOString().slice(0, 10),
      price: round2(room.pricePerNight * this.nightCoefficient(date)),
    }));
    const roomCost = round2(nightly.reduce((s, n) => s + n.price, 0));
    const discount = round2(roomCost * this.discountRate(nights));
    return { strategy: this.name, label: this.label, nights, roomCost, discount, nightly };
  }
}

module.exports = PricingStrategy;
