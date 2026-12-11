'use strict';
const ServiceDecorator = require('./ServiceDecorator');

/** SPA: гостям номерів «Люкс» — знижка 20%. */
class SpaDecorator extends ServiceDecorator {
  adjust(price) { return this.ctx.room.categoryCode === 'luxury' ? price * 0.8 : price; }
  note() { return this.ctx.room.categoryCode === 'luxury' ? 'знижка 20% для «Люкс»' : null; }
}
module.exports = SpaDecorator;
