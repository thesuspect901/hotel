'use strict';
const HttpError = require('../utils/HttpError');

/** Каталог номерів: пошук, фільтри, картка номера, довідники. */
class CatalogService {
  constructor({ roomRepository, categoryRepository, amenityRepository, serviceRepository }) {
    this.rooms = roomRepository;
    this.categories = categoryRepository;
    this.amenities = amenityRepository;
    this.services = serviceRepository;
  }

  search(query) {
    const amenities = query.amenities ? String(query.amenities).split(',').filter(Boolean) : [];
    const hasDates = query.checkIn && query.checkOut && query.checkOut > query.checkIn;
    return this.rooms.search({
      category: query.category,
      minPrice: query.minPrice,
      maxPrice: query.maxPrice,
      guests: query.guests,
      amenities,
      checkIn: hasDates ? query.checkIn : undefined,
      checkOut: hasDates ? query.checkOut : undefined,
      sort: query.sort,
    });
  }

  async getRoom(id) {
    const room = await this.rooms.findById(id);
    if (!room || !room.isActive) throw HttpError.notFound('Номер не знайдено');
    const busy = await this.rooms.busyRanges(id);
    return { ...room.toJSON(), busy };
  }

  async filters() {
    const [categories, amenities, services] = await Promise.all([
      this.categories.findAll(), this.amenities.findAll(), this.services.findAll(),
    ]);
    return { categories, amenities, services };
  }
}

module.exports = CatalogService;
