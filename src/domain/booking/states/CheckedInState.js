'use strict';
const BookingState = require('./BookingState');

class CheckedInState extends BookingState {
  get name() { return 'checked_in'; }
  get label() { return 'Гість проживає'; }
  complete() { return 'completed'; }
  canExtend() { return true; }
  get occupiesRoom() { return true; }
}
module.exports = CheckedInState;
