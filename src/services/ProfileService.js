'use strict';
const HttpError = require('../utils/HttpError');
const config = require('../config');

/** Персональний кабінет: профіль, бонуси, сповіщення. */
class ProfileService {
  constructor({ userRepository, bonusRepository, notificationRepository }) {
    this.users = userRepository;
    this.bonuses = bonusRepository;
    this.notifications = notificationRepository;
  }

  async getProfile(userId) {
    const user = await this.users.findById(userId);
    if (!user) throw HttpError.notFound('Користувача не знайдено');
    const completed = await this.users.countCompletedBookings(userId);
    const min = config.business.regularClientMinBookings;
    return {
      ...user,
      completedBookings: completed,
      isRegularClient: completed >= min,
      bookingsToRegular: Math.max(0, min - completed),
    };
  }

  updateProfile(userId, data) { return this.users.updateProfile(userId, data); }
  bonusHistory(userId) { return this.bonuses.history(userId); }
  notificationsOf(userId) { return this.notifications.findByUser(userId); }
  markNotificationsRead(userId) { return this.notifications.markAllRead(userId); }
}

module.exports = ProfileService;
