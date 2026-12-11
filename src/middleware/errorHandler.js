'use strict';
const HttpError = require('../utils/HttpError');
const DomainError = require('../utils/DomainError');

/** Остання ланка ланцюжка: перетворює будь-яку помилку на JSON-відповідь. */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  if (err instanceof HttpError || err instanceof DomainError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: 'Запис з такими унікальними даними вже існує' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Некоректний JSON' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Внутрішня помилка сервера' });
}

function notFound(req, res) {
  res.status(404).json({ error: `Маршрут ${req.method} ${req.originalUrl} не знайдено` });
}

module.exports = { errorHandler, notFound };
