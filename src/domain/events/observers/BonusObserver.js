'use strict';
const { Events } = require('../EventBus');

/**
 * GoF: Observer — конкретний спостерігач.
 * Нараховує бонуси після завершення проживання та повертає списані бонуси при скасуванні.
 */
class BonusObserver {
  constructor({ bonusRepository, roomRepository }) {
    this.bonusRepository = bonusRepository;
    this.roomRepository = roomRepository;
  }

  async update(event, { booking }) {
    if (event === Events.BOOKING_COMPLETED) {
      const room = await this.roomRepository.findById(booking.room_id);
      const points = Math.floor(Number(booking.total_price) * room.bonusRate);
      if (points > 0) {
        await this.bonusRepository.add(booking.user_id, booking.id, points, 'earn',
          `Нараховано ${Math.round(room.bonusRate * 100)}% за бронювання №${booking.id}`);
        await this.bonusRepository.setBookingEarned(booking.id, points);
      }
    }
    if (event === Events.BOOKING_CANCELLED && booking.bonus_used > 0) {
      await this.bonusRepository.add(booking.user_id, booking.id, booking.bonus_used, 'refund',
        `Повернення бонусів за скасоване бронювання №${booking.id}`);
    }
  }
}

module.exports = BonusObserver;
