'use strict';
const EconomyRoom = require('./EconomyRoom');
const StandardRoom = require('./StandardRoom');
const LuxuryRoom = require('./LuxuryRoom');

/**
 * GoF: Factory Method.
 * Створює об'єкт потрібного підкласу Room за кодом категорії з БД.
 * Нові категорії реєструються через register() без зміни коду клієнтів (OCP).
 */
class RoomFactory {
  static #registry = new Map([
    ['economy', EconomyRoom],
    ['standard', StandardRoom],
    ['luxury', LuxuryRoom],
  ]);

  static register(categoryCode, RoomClass) {
    RoomFactory.#registry.set(categoryCode, RoomClass);
  }

  /** @param {object} row рядок з БД (rooms JOIN room_categories) */
  static create(row) {
    const RoomClass = RoomFactory.#registry.get(row.category_code) || StandardRoom;
    return new RoomClass(row);
  }

  static supportedCategories() {
    return [...RoomFactory.#registry.keys()];
  }
}

module.exports = RoomFactory;
