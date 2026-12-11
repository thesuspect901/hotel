'use strict';
const DomainError = require('../../utils/DomainError');
const { parseDate, nightsBetween, today } = require('../../utils/dates');
const { round2 } = require('../../utils/money');
const PricingStrategyResolver = require('../pricing/PricingStrategyResolver');
const { composeStayCost } = require('../extras/ExtrasComposer');
const config = require('../../config');

/**
 * GoF: Builder.
 * Покрокове складання бронювання: клієнт → номер → дати → гості → послуги → бонуси.
 * build() перевіряє інваріанти та розраховує всі суми (через Strategy та Decorator).
 */
class BookingBuilder {
  constructor(resolver = new PricingStrategyResolver()) {
    this.resolver = resolver;
    this.reset();
  }

  reset() {
    this.data = { services: [], bonusToUse: 0, guests: 1, comment: null };
    return this;
  }

  forClient(user, { isRegularClient = false } = {}) {
    this.data.user = user;
    this.data.isRegularClient = isRegularClient;
    return this;
  }

  forRoom(room) { this.data.room = room; return this; }

  withDates(checkIn, checkOut) {
    this.data.checkIn = checkIn;
    this.data.checkOut = checkOut;
    return this;
  }

  withGuests(guests) { this.data.guests = Number(guests) || 1; return this; }

  withServices(services) { this.data.services = services || []; return this; }

  useBonuses(points) { this.data.bonusToUse = Math.max(0, Math.floor(Number(points) || 0)); return this; }

  withComment(comment) { this.data.comment = comment ? String(comment).slice(0, 255) : null; return this; }

  /** Дозволити дати в минулому (для історичних даних / seed). */
  allowPastDates(flag = true) { this.data.allowPast = flag; return this; }

  /** Примусово задати стратегію (при продовженні зберігаємо попередню логіку вибору). */
  withStrategy(name) { this.data.strategyName = name; return this; }

  #validate() {
    const { user, room, checkIn, checkOut, guests, allowPast } = this.data;
    if (!user) throw new DomainError('Не вказано клієнта', 400);
    if (!room) throw new DomainError('Не вказано номер', 400);
    if (!room.isActive) throw new DomainError('Номер недоступний для бронювання');
    if (!parseDate(checkIn) || !parseDate(checkOut)) throw new DomainError('Невірний формат дат (YYYY-MM-DD)', 400);
    if (checkOut <= checkIn) throw new DomainError('Дата виїзду має бути пізніше дати заїзду', 400);
    if (!allowPast && checkIn < today()) throw new DomainError('Дата заїзду не може бути в минулому', 400);
    if (nightsBetween(checkIn, checkOut) > 60) throw new DomainError('Максимальний термін перебування — 60 ночей', 400);
    if (!room.canHost(guests)) throw new DomainError(`Номер розрахований максимум на ${room.capacity} гостей`, 400);
  }

  build() {
    this.#validate();
    const d = this.data;
    const nights = nightsBetween(d.checkIn, d.checkOut);

    // Strategy: розрахунок вартості проживання
    const strategy = d.strategyName
      ? this.resolver.byName(d.strategyName)
      : this.resolver.resolve({ nights, isRegularClient: d.isRegularClient });
    const pricing = strategy.calculate(d.room, d.checkIn, d.checkOut);

    // Decorator: додаткові послуги
    const cost = composeStayCost(pricing, d.services, { nights, guests: d.guests, room: d.room });
    const beforeBonus = cost.getCost();

    // Бонуси: не більше балансу та не більше 30% вартості
    const maxByShare = Math.floor(beforeBonus * config.business.maxBonusShare);
    const balance = Number(d.user.bonus_balance ?? d.user.bonusBalance ?? 0);
    const bonusUsed = Math.min(d.bonusToUse, balance, maxByShare);

    const totalPrice = round2(beforeBonus - bonusUsed);
    const result = {
      userId: d.user.id,
      roomId: d.room.id,
      room: { id: d.room.id, number: d.room.number, title: d.room.title, category: d.room.categoryCode },
      checkIn: d.checkIn,
      checkOut: d.checkOut,
      nights,
      guests: d.guests,
      pricingStrategy: pricing.strategy,
      pricingLabel: pricing.label,
      nightly: pricing.nightly,
      roomCost: pricing.roomCost,
      discount: pricing.discount,
      servicesCost: cost.getServicesCost(),
      services: cost.getItems(),
      bonusUsed,
      maxBonusAllowed: Math.min(balance, maxByShare),
      totalPrice,
      expectedBonus: Math.floor(totalPrice * d.room.bonusRate),
      comment: d.comment,
    };
    this.reset();
    return result;
  }
}

module.exports = BookingBuilder;
