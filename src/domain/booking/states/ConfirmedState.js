'use strict';
const BookingState = require('./BookingState');

class ConfirmedState extends BookingState {
  get name() { return 'confirmed'; }
  get label() { return 'Підтверджено'; }
  checkIn() { return 'checked_in'; }
  cancel() { return 'cancelled'; }
  canExtend() { return true; }
  get occupiesRoom() { return true; }
}
module.exports = ConfirmedState;
