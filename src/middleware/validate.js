'use strict';
const HttpError = require('../utils/HttpError');

/** Набір правил валідації. Кожне правило повертає текст помилки або null. */
const RULES = {
  required: (v) => (v === undefined || v === null || String(v).trim() === '' ? 'обов\'язкове поле' : null),
  email: (v) => (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'невірний формат e-mail' : null),
  date: (v) => (v && !/^\d{4}-\d{2}-\d{2}$/.test(v) ? 'дата у форматі YYYY-MM-DD' : null),
  number: (v) => (v !== undefined && v !== '' && Number.isNaN(Number(v)) ? 'має бути числом' : null),
  positive: (v) => (v !== undefined && v !== '' && !(Number(v) > 0) ? 'має бути більше 0' : null),
  integer: (v) => (v !== undefined && v !== '' && !Number.isInteger(Number(v)) ? 'має бути цілим числом' : null),
  array: (v) => (v !== undefined && !Array.isArray(v) ? 'має бути масивом' : null),
  min6: (v) => (v && String(v).length < 6 ? 'мінімум 6 символів' : null),
};

/**
 * Ланка ланцюжка обробників — перевірка тіла / query запиту.
 * @example validate({ body: { email: ['required', 'email'] } })
 */
function validate(schema) {
  return (req, _res, next) => {
    const errors = {};
    for (const [part, fields] of Object.entries(schema)) {
      for (const [field, rules] of Object.entries(fields)) {
        for (const rule of rules) {
          const msg = RULES[rule](req[part]?.[field]);
          if (msg) { errors[field] = msg; break; }
        }
      }
    }
    return Object.keys(errors).length
      ? next(HttpError.badRequest('Помилка валідації даних', errors))
      : next();
  };
}

module.exports = { validate };
