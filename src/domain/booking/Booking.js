'use strict';
const PendingState = require('./states/PendingState');
const ConfirmedState = require('./states/ConfirmedState');
const CheckedInState = require('./states/CheckedInState');
const CompletedState = require('./states/CompletedState');
const CancelledState = require('./states/CancelledState');

const STATES = {
  pending: PendingState,
  confirmed: ConfirmedState,
  checked_in: CheckedInState,
  completed: CompletedState,
  cancelled: CancelledState,
};

/** Статуси, при яких бронювання займає номер на свої дати. */
const ACTIVE_STATUSES = ['pending', 'confirmed', 'checked_in'];

/**
 * Сутність «Бронювання» — контекст патерну State.
 * Делегує рішення про допустимість дій поточному об'єкту-стану.
 */
class Booking {
  constructor(row) {
    Object.assign(this, row);
    this.#setState(row.status);
  }

  #setState(status) {
    const StateClass = STATES[status];
    if (!StateClass) throw new Error(`Unknown booking status: ${status}`);
    this.state = new StateClass(this);
    this.status = status;
  }

  get statusLabel() { return this.state.label; }

  /** Виконати перехід: action ∈ confirm | checkIn | complete | cancel. Повертає новий статус. */
  apply(action) {
    const next = this.state[action]();
    this.#setState(next);
    return next;
  }

  canExtend() { return this.state.canExtend(); }

  toJSON() {
    const { state, ...rest } = this;
    return { ...rest, statusLabel: this.statusLabel, canExtend: this.canExtend() };
  }

  static labelOf(status) { return new STATES[status](null).label; }
}

Booking.ACTIVE_STATUSES = ACTIVE_STATUSES;
Booking.STATUSES = Object.keys(STATES);

module.exports = Booking;
