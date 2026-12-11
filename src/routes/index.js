'use strict';
const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const h = require('../middleware/asyncHandler');

/**
 * REST API маршрути.
 *  /api/auth/*          — реєстрація, вхід
 *  /api/rooms/*         — каталог (публічний)
 *  /api/bookings/*      — бронювання клієнта
 *  /api/profile/*       — особистий кабінет
 *  /api/admin/*         — адмін-панель (роль admin)
 */
function createRouter(c) {
  const r = express.Router();
  const auth = authenticate(c.authService);
  const optionalAuth = authenticate(c.authService, { optional: true });
  const adminOnly = [auth, authorize('admin')];

  const bookingSchema = {
    body: {
      roomId: ['required', 'integer'], checkIn: ['required', 'date'], checkOut: ['required', 'date'],
      guests: ['required', 'integer', 'positive'], serviceIds: ['array'],
    },
  };
  const roomSchema = {
    body: {
      number: ['required'], categoryId: ['required', 'integer'], title: ['required'],
      pricePerNight: ['required', 'number', 'positive'], capacity: ['required', 'integer', 'positive'],
    },
  };
  const serviceSchema = { body: { code: ['required'], name: ['required'], price: ['required', 'number'] } };

  // --- auth ---
  r.post('/auth/register', validate({
    body: { fullName: ['required'], email: ['required', 'email'], password: ['required', 'min6'] },
  }), h(c.authController.register));
  r.post('/auth/login', validate({ body: { email: ['required', 'email'], password: ['required'] } }),
    h(c.authController.login));
  r.get('/auth/me', auth, h(c.authController.me));

  // --- каталог ---
  r.get('/catalog/filters', h(c.catalogController.filters));
  r.get('/rooms', validate({ query: { checkIn: ['date'], checkOut: ['date'], guests: ['integer'] } }),
    h(c.catalogController.list));
  r.get('/rooms/:id', h(c.catalogController.get));

  // --- бронювання ---
  r.post('/bookings/quote', optionalAuth, validate(bookingSchema), h(c.bookingController.quote));
  r.post('/bookings', auth, validate(bookingSchema), h(c.bookingController.create));
  r.get('/bookings/my', auth, h(c.bookingController.mine));
  r.post('/bookings/:id/cancel', auth, h(c.bookingController.cancel));
  r.post('/bookings/:id/extend', auth, validate({ body: { checkOut: ['required', 'date'] } }),
    h(c.bookingController.extend));

  // --- кабінет ---
  r.get('/profile', auth, h(c.profileController.get));
  r.put('/profile', auth, validate({ body: { fullName: ['required'] } }), h(c.profileController.update));
  r.get('/profile/bonuses', auth, h(c.profileController.bonuses));
  r.get('/profile/notifications', auth, h(c.profileController.notifications));
  r.post('/profile/notifications/read', auth, h(c.profileController.readNotifications));

  // --- адмін ---
  const a = c.adminController;
  r.get('/admin/dashboard', ...adminOnly, h(a.dashboard));
  r.get('/admin/rooms', ...adminOnly, h(a.rooms));
  r.post('/admin/rooms', ...adminOnly, validate(roomSchema), h(a.createRoom));
  r.put('/admin/rooms/:id', ...adminOnly, validate(roomSchema), h(a.updateRoom));
  r.delete('/admin/rooms/:id', ...adminOnly, h(a.deleteRoom));
  r.get('/admin/categories', ...adminOnly, h(a.categories));
  r.put('/admin/categories/:id', ...adminOnly, validate({ body: { name: ['required'] } }), h(a.updateCategory));
  r.get('/admin/services', ...adminOnly, h(a.services));
  r.post('/admin/services', ...adminOnly, validate(serviceSchema), h(a.createService));
  r.put('/admin/services/:id', ...adminOnly, validate(serviceSchema), h(a.updateService));
  r.get('/admin/amenities', ...adminOnly, h(a.amenities));
  r.post('/admin/amenities', ...adminOnly, validate({ body: { code: ['required'], name: ['required'] } }), h(a.createAmenity));
  r.delete('/admin/amenities/:id', ...adminOnly, h(a.deleteAmenity));
  r.get('/admin/bookings', ...adminOnly, h(a.bookingsList));
  r.post('/admin/bookings/:id/:action(confirm|checkIn|complete|cancel)', ...adminOnly, h(a.bookingAction));
  r.get('/admin/clients', ...adminOnly, h(a.clients));
  r.get('/admin/reports', ...adminOnly, h(a.reportTypes));
  r.get('/admin/reports/:type', ...adminOnly, h(a.report));

  return r;
}

module.exports = { createRouter };
