'use strict';
const ServiceDecorator = require('./ServiceDecorator');

/** Трансфер: для групи понад 4 гостей потрібне друге авто (×2); у «Люкс» — безкоштовно. */
class TransferDecorator extends ServiceDecorator {
  adjust(price) {
    if (this.ctx.room.includesService('transfer')) return 0;
    return this.ctx.guests > 4 ? price * 2 : price;
  }
  note() {
    if (this.ctx.room.includesService('transfer')) return 'включено у вартість номера';
    return this.ctx.guests > 4 ? 'два автомобілі' : null;
  }
}
module.exports = TransferDecorator;
