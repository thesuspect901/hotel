'use strict';
const BookingState = require('./BookingState');

class PendingState extends BookingState {
  get name() { return 'pending'; }
  get label() { return 'Очікує підтвердження'; }
  confirm() { return 'confirmed'; }
  cancel() { return 'cancelled'; }
  canExtend() { return true; }
  get occupiesRoom() { return true; }
}
module.exports = PendingState;
