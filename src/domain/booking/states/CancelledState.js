'use strict';
const BookingState = require('./BookingState');

class CancelledState extends BookingState {
  get name() { return 'cancelled'; }
  get label() { return 'Скасовано'; }
}
module.exports = CancelledState;
