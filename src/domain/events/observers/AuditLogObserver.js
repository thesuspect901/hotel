'use strict';

/** GoF: Observer — журналює всі доменні події в консоль сервера. */
class AuditLogObserver {
  constructor(logger = console) { this.logger = logger; }
  async update(event, { booking, actor }) {
    this.logger.log(`[audit] ${new Date().toISOString()} ${event} booking=${booking.id} by=${actor?.email ?? 'system'}`);
  }
}

module.exports = AuditLogObserver;
