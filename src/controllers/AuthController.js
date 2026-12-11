'use strict';

/** GRASP Controller: приймає HTTP-запити автентифікації та делегує їх AuthService. */
class AuthController {
  constructor({ authService, profileService }) {
    this.auth = authService;
    this.profiles = profileService;
  }
  register = async (req, res) => res.status(201).json(await this.auth.register(req.body));
  login = async (req, res) => res.json(await this.auth.login(req.body));
  me = async (req, res) => res.json(await this.profiles.getProfile(req.user.id));
}
module.exports = AuthController;
