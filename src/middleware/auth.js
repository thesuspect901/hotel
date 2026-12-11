'use strict';
const HttpError = require('../utils/HttpError');

/**
 * GoF: Chain of Responsibility (через middleware Express).
 * Запит проходить ланцюжок обробників: authenticate → authorize → validate → controller.
 * Кожна ланка або передає запит далі (next()), або перериває ланцюжок помилкою.
 */
function authenticate(authService, { optional = false } = {}) {
  return (req, _res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return optional ? next() : next(HttpError.unauthorized());
    try {
      req.user = authService.verifyToken(token);
      return next();
    } catch (err) {
      return optional ? next() : next(err);
    }
  };
}

function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(HttpError.unauthorized());
    if (!roles.includes(req.user.role)) return next(HttpError.forbidden());
    return next();
  };
}

module.exports = { authenticate, authorize };
