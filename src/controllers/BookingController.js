'use strict';

const toInput = (b) => ({
  roomId: Number(b.roomId),
  checkIn: b.checkIn,
  checkOut: b.checkOut,
  guests: Number(b.guests) || 1,
  serviceIds: (b.serviceIds || []).map(Number),
  bonusToUse: Number(b.bonusToUse) || 0,
  comment: b.comment,
});

class BookingController {
  constructor({ bookingService }) { this.bookings = bookingService; }
  quote = async (req, res) => res.json(await this.bookings.quote(req.user?.id, toInput(req.body)));
  create = async (req, res) => res.status(201).json(await this.bookings.create(req.user, toInput(req.body)));
  mine = async (req, res) => res.json(await this.bookings.listForUser(req.user.id));
  cancel = async (req, res) => res.json(await this.bookings.cancelByClient(req.user, Number(req.params.id)));
  extend = async (req, res) => res.json(await this.bookings.extend(req.user, Number(req.params.id), req.body.checkOut));
}
module.exports = BookingController;
