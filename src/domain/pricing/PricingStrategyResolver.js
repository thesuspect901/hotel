'use strict';
const StandardPricingStrategy = require('./StandardPricingStrategy');
const LongStayPricingStrategy = require('./LongStayPricingStrategy');
const LoyaltyPricingStrategy = require('./LoyaltyPricingStrategy');

/**
 * Обирає стратегію ціноутворення (контекст Strategy).
 * Пріоритет: тривале перебування > постійний клієнт > стандарт.
 */
class PricingStrategyResolver {
  constructor() {
    this.strategies = {
      standard: new StandardPricingStrategy(),
      long_stay: new LongStayPricingStrategy(),
      loyalty: new LoyaltyPricingStrategy(),
    };
  }

  resolve({ nights, isRegularClient }) {
    if (nights >= 7) return this.strategies.long_stay;
    if (isRegularClient) return this.strategies.loyalty;
    return this.strategies.standard;
  }

  byName(name) {
    return this.strategies[name] || this.strategies.standard;
  }
}

module.exports = PricingStrategyResolver;
