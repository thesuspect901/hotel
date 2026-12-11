'use strict';
const StayCost = require('./StayCost');
const MealDecorator = require('./MealDecorator');
const TransferDecorator = require('./TransferDecorator');
const SpaDecorator = require('./SpaDecorator');
const GenericServiceDecorator = require('./GenericServiceDecorator');

const DECORATORS = {
  meal: MealDecorator,
  transfer: TransferDecorator,
  spa: SpaDecorator,
  other: GenericServiceDecorator,
};

/**
 * Будує ланцюжок декораторів для обраних послуг:
 * SpaDecorator(TransferDecorator(MealDecorator(StayCost)))
 */
function composeStayCost(pricing, services, ctx) {
  return services.reduce((component, service) => {
    const Decorator = DECORATORS[service.kind] || GenericServiceDecorator;
    return new Decorator(component, service, ctx);
  }, new StayCost(pricing));
}

module.exports = { composeStayCost };
