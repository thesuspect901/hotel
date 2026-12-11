'use strict';
const BookingState = require('./BookingState');

class CompletedState extends BookingState {
  get name() { return 'completed'; }
  get label() { return 'Завершено'; }
}
module.exports = CompletedState;
