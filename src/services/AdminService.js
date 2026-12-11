'use strict';
const HttpError = require('../utils/HttpError');
const { today } = require('../utils/dates');

/** Адміністрування: номери, послуги, зручності, клієнти, дашборд. */
class AdminService {
  constructor({ roomRepository, serviceRepository, amenityRepository, categoryRepository, userRepository, bookingRepository }) {
    this.rooms = roomRepository;
    this.services = serviceRepository;
    this.amenities = amenityRepository;
    this.categories = categoryRepository;
    this.users = userRepository;
    this.bookings = bookingRepository;
  }

  dashboard() { return this.bookings.dashboardStats(today()); }

  listRooms() { return this.rooms.search({ includeInactive: true }); }

  async createRoom(data) {
    if (!(await this.categories.findById(data.categoryId))) throw HttpError.badRequest('Невідома категорія');
    return this.rooms.create(data);
  }

  async updateRoom(id, data) {
    if (!(await this.rooms.findById(id))) throw HttpError.notFound('Номер не знайдено');
    return this.rooms.update(id, data);
  }

  /** Номер з історією бронювань не видаляється, а деактивується. */
  async deleteRoom(id) {
    const room = await this.rooms.findById(id);
    if (!room) throw HttpError.notFound('Номер не знайдено');
    if (await this.rooms.hasBookings(id)) {
      await this.rooms.update(id, { ...this.#roomData(room), isActive: false });
      return { deactivated: true };
    }
    await this.rooms.remove(id);
    return { deleted: true };
  }

  #roomData(room) {
    return {
      number: room.number, categoryId: room.categoryId, title: room.title, description: room.description,
      pricePerNight: room.pricePerNight, capacity: room.capacity, floor: room.floor,
      areaM2: room.areaM2, imageUrl: room.imageUrl,
    };
  }

  listServices() { return this.services.findAll({ activeOnly: false }); }
  createService(data) { return this.services.create(data); }
  async updateService(id, data) {
    if (!(await this.services.findById(id))) throw HttpError.notFound('Послугу не знайдено');
    return this.services.update(id, data);
  }

  listAmenities() { return this.amenities.findAll(); }
  createAmenity(data) { return this.amenities.create(data); }
  deleteAmenity(id) { return this.amenities.remove(id); }

  listCategories() { return this.categories.findAll(); }
  updateCategory(id, data) { return this.categories.update(id, data); }

  listClients() { return this.users.listClients(); }
}

module.exports = AdminService;
