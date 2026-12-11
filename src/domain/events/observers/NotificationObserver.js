'use strict';
const { Events } = require('../EventBus');

const MESSAGES = {
  [Events.BOOKING_CREATED]: (b) => `Бронювання №${b.id} створено (${b.check_in} — ${b.check_out}). Очікуйте підтвердження.`,
  [Events.BOOKING_CONFIRMED]: (b) => `Бронювання №${b.id} підтверджено адміністрацією. Чекаємо на вас ${b.check_in}!`,
  [Events.BOOKING_CHECKED_IN]: (b) => `Ласкаво просимо! Ви заселені за бронюванням №${b.id}.`,
  [Events.BOOKING_COMPLETED]: (b) => `Дякуємо, що обрали наш готель! Бронювання №${b.id} завершено, бонуси нараховано.`,
  [Events.BOOKING_CANCELLED]: (b) => `Бронювання №${b.id} скасовано.`,
  [Events.BOOKING_EXTENDED]: (b) => `Перебування за бронюванням №${b.id} продовжено до ${b.check_out}.`,
};

/** GoF: Observer — створює сповіщення в особистому кабінеті клієнта. */
class NotificationObserver {
  constructor({ notificationRepository }) {
    this.notificationRepository = notificationRepository;
  }

  async update(event, { booking }) {
    const make = MESSAGES[event];
    if (make) await this.notificationRepository.create(booking.user_id, make(booking));
  }
}

module.exports = NotificationObserver;
