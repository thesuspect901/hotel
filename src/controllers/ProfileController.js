'use strict';

class ProfileController {
  constructor({ profileService }) { this.profiles = profileService; }
  get = async (req, res) => res.json(await this.profiles.getProfile(req.user.id));
  update = async (req, res) => res.json(await this.profiles.updateProfile(req.user.id, req.body));
  bonuses = async (req, res) => res.json(await this.profiles.bonusHistory(req.user.id));
  notifications = async (req, res) => res.json(await this.profiles.notificationsOf(req.user.id));
  readNotifications = async (req, res) => {
    await this.profiles.markNotificationsRead(req.user.id);
    res.json({ ok: true });
  };
}
module.exports = ProfileController;
