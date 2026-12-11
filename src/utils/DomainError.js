'use strict';
/** Порушення бізнес-правила предметної області (обробник поверне HTTP 409/400). */
class DomainError extends Error {
  constructor(message, status = 409) {
    super(message);
    this.status = status;
  }
}
module.exports = DomainError;
