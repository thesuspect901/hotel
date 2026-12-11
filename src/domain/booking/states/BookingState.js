'use strict';
const DomainError = require('../../../utils/DomainError');

/**
 * GoF: State — абстрактний стан бронювання.
 * Кожен конкретний стан вирішує, які переходи та дії дозволені.
 * За замовчуванням усе заборонено; підкласи перевизначають дозволене.
 */
class BookingState {
  constructor(booking) { this.booking = booking; }
  get name() { throw new Error('not implemented'); }
  get label() { throw new Error('not implemented'); }

  #deny(action) {
    throw new DomainError(`Дія «${action}» недоступна для бронювання у статусі «${this.label}»`);
  }

  confirm() { this.#deny('підтвердити'); }
  checkIn() { this.#deny('заселити'); }
  complete() { this.#deny('завершити'); }
  cancel() { this.#deny('скасувати'); }
  /** Чи можна продовжити перебування (змінити дату виїзду). */
  canExtend() { return false; }
  /** Чи є бронювання «активним» (займає номер). */
  get occupiesRoom() { return false; }
}

module.exports = BookingState;
