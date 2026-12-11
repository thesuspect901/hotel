'use strict';
const PricingStrategy = require('./PricingStrategy');

/** Стандартний тариф — без знижки. */
class StandardPricingStrategy extends PricingStrategy {
  get name() { return 'standard'; }
  get label() { return 'Стандартний тариф'; }
}
module.exports = StandardPricingStrategy;
