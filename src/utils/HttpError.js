'use strict';

/** Помилка з HTTP-статусом — обробляється централізовано в errorHandler. */
class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
  static badRequest(msg, details) { return new HttpError(400, msg, details); }
  static unauthorized(msg = 'Потрібна авторизація') { return new HttpError(401, msg); }
  static forbidden(msg = 'Недостатньо прав') { return new HttpError(403, msg); }
  static notFound(msg = 'Не знайдено') { return new HttpError(404, msg); }
  static conflict(msg) { return new HttpError(409, msg); }
}

module.exports = HttpError;
