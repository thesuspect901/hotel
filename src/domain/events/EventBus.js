'use strict';

/**
 * GoF: Observer — суб'єкт (Subject).
 * Публікує доменні події; підписники (observers) реагують на них незалежно один від одного.
 * Сервіс бронювань не знає, хто саме слухає його події (Low Coupling).
 */
class EventBus {
  constructor() {
    /** @type {Map<string, Set<{update:Function}>>} */
    this.observers = new Map();
  }

  /** Підписати спостерігача на одну чи кілька подій ('*' — на всі). */
  subscribe(events, observer) {
    for (const e of [].concat(events)) {
      if (!this.observers.has(e)) this.observers.set(e, new Set());
      this.observers.get(e).add(observer);
    }
    return () => this.unsubscribe(events, observer);
  }

  unsubscribe(events, observer) {
    for (const e of [].concat(events)) this.observers.get(e)?.delete(observer);
  }

  /** Сповістити всіх підписників; помилка одного не зупиняє інших. */
  async publish(event, payload) {
    const targets = new Set([...(this.observers.get(event) || []), ...(this.observers.get('*') || [])]);
    const results = await Promise.allSettled([...targets].map((o) => o.update(event, payload)));
    results
      .filter((r) => r.status === 'rejected')
      .forEach((r) => console.error(`[EventBus] observer failed on ${event}:`, r.reason));
  }
}

EventBus.Events = Object.freeze({
  BOOKING_CREATED: 'booking.created',
  BOOKING_CONFIRMED: 'booking.confirmed',
  BOOKING_CHECKED_IN: 'booking.checked_in',
  BOOKING_COMPLETED: 'booking.completed',
  BOOKING_CANCELLED: 'booking.cancelled',
  BOOKING_EXTENDED: 'booking.extended',
});

module.exports = EventBus;
