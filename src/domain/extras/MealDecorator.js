'use strict';
const ServiceDecorator = require('./ServiceDecorator');

/** Харчування: у номерах «Люкс» включене у вартість. */
class MealDecorator extends ServiceDecorator {
  adjust(price) { return this.ctx.room.includesService('meal') ? 0 : price; }
  note() { return this.ctx.room.includesService('meal') ? 'включено у вартість номера' : null; }
}
module.exports = MealDecorator;
