'use strict';
/** Обгортка для async-контролерів: передає відхилені проміси в errorHandler. */
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
