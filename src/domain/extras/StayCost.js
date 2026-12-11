'use strict';
const { round2 } = require('../../utils/money');

/**
 * GoF: Decorator — базовий компонент.
 * Вартість проживання в номері (після знижки тарифу) без додаткових послуг.
 */
class StayCost {
  /** @param {{roomCost:number, discount:number}} pricing */
  constructor(pricing) {
    this.pricing = pricing;
  }
  getCost() { return round2(this.pricing.roomCost - this.pricing.discount); }
  getServicesCost() { return 0; }
  /** Перелік обраних послуг з цінами. */
  getItems() { return []; }
}

module.exports = StayCost;
