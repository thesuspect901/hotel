'use strict';
const ServiceDecorator = require('./ServiceDecorator');

/** Будь-яка інша послуга, додана адміністратором, — без особливих правил. */
class GenericServiceDecorator extends ServiceDecorator {}
module.exports = GenericServiceDecorator;
