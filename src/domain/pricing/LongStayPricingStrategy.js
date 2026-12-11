'use strict';
const PricingStrategy = require('./PricingStrategy');

/** Тривале перебування: від 7 ночей — 10%, від 14 ночей — 15% знижки. */
class LongStayPricingStrategy extends PricingStrategy {
  get name() { return 'long_stay'; }
  get label() { return 'Тривале перебування'; }
  discountRate(nights) {
    if (nights >= 14) return 0.15;
    if (nights >= 7) return 0.10;
    return 0;
  }
}
module.exports = LongStayPricingStrategy;
