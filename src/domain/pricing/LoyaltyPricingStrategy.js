'use strict';
const PricingStrategy = require('./PricingStrategy');

/** Постійний клієнт (від 3 завершених бронювань) — 5% знижки. */
class LoyaltyPricingStrategy extends PricingStrategy {
  get name() { return 'loyalty'; }
  get label() { return 'Тариф постійного клієнта'; }
  discountRate() { return 0.05; }
}
module.exports = LoyaltyPricingStrategy;
