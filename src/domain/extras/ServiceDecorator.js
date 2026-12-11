'use strict';
const { round2 } = require('../../utils/money');

/**
 * GoF: Decorator — абстрактний декоратор.
 * «Обгортає» вартість бронювання і додає до неї вартість однієї додаткової послуги.
 * Декоратори можна комбінувати в довільній кількості та порядку.
 */
class ServiceDecorator {
  /**
   * @param {StayCost|ServiceDecorator} inner обгорнутий компонент
   * @param {object} service рядок таблиці services
   * @param {{nights:number, guests:number, room:import('../rooms/Room')}} ctx
   */
  constructor(inner, service, ctx) {
    this.inner = inner;
    this.service = service;
    this.ctx = ctx;
  }

  /** Базова ціна послуги залежно від типу тарифікації. */
  basePrice() {
    const { price, pricing_type: type } = this.service;
    const { nights, guests } = this.ctx;
    const p = Number(price);
    switch (type) {
      case 'per_night': return p * nights;
      case 'per_person_night': return p * nights * guests;
      case 'per_person': return p * guests;
      default: return p; // per_stay
    }
  }

  /** Хук для конкретних декораторів (знижки, включені послуги тощо). */
  adjust(price) { return price; }

  note() { return null; }

  ownCost() { return round2(this.adjust(this.basePrice())); }

  getServicesCost() { return round2(this.inner.getServicesCost() + this.ownCost()); }

  getCost() { return round2(this.inner.getCost() + this.ownCost()); }

  getItems() {
    return [
      ...this.inner.getItems(),
      {
        serviceId: this.service.id,
        code: this.service.code,
        name: this.service.name,
        price: this.ownCost(),
        note: this.note(),
      },
    ];
  }
}

module.exports = ServiceDecorator;
