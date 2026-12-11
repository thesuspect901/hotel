'use strict';

/**
 * Базовий (абстрактний) клас номера.
 * Підкласи визначають поведінку, специфічну для категорії:
 * ставку нарахування бонусів, умови безкоштовного скасування та послуги, що входять у вартість.
 */
class Room {
  constructor(data) {
    if (new.target === Room) throw new TypeError('Room is abstract — use RoomFactory');
    this.id = data.id;
    this.number = data.number;
    this.categoryId = data.category_id;
    this.categoryCode = data.category_code;
    this.categoryName = data.category_name;
    this.title = data.title;
    this.description = data.description;
    this.pricePerNight = Number(data.price_per_night);
    this.capacity = Number(data.capacity);
    this.floor = Number(data.floor);
    this.areaM2 = data.area_m2 != null ? Number(data.area_m2) : null;
    this.imageUrl = data.image_url;
    this.isActive = Boolean(data.is_active);
    this.amenities = data.amenities || [];
  }

  /** Частка вартості, що повертається бонусами (перевизначається). */
  get bonusRate() { return 0.03; }

  /** За скільки днів до заїзду можна скасувати без штрафу. */
  get freeCancellationDays() { return 1; }

  /** Види додаткових послуг, що вже включені у вартість номера. */
  get includedServiceKinds() { return []; }

  includesService(kind) { return this.includedServiceKinds.includes(kind); }

  canHost(guests) { return guests >= 1 && guests <= this.capacity; }

  toJSON() {
    return {
      id: this.id,
      number: this.number,
      categoryId: this.categoryId,
      category: this.categoryCode,
      categoryName: this.categoryName,
      title: this.title,
      description: this.description,
      pricePerNight: this.pricePerNight,
      capacity: this.capacity,
      floor: this.floor,
      areaM2: this.areaM2,
      imageUrl: this.imageUrl,
      isActive: this.isActive,
      amenities: this.amenities,
      bonusRate: this.bonusRate,
      freeCancellationDays: this.freeCancellationDays,
      includedServices: this.includedServiceKinds,
    };
  }
}

module.exports = Room;
