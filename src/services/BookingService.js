'use strict';
const HttpError = require('../utils/HttpError');
const DomainError = require('../utils/DomainError');
const BookingBuilder = require('../domain/booking/BookingBuilder');
const EventBus = require('../domain/events/EventBus');
const { nightsBetween, today } = require('../utils/dates');
const config = require('../config');

const { Events } = EventBus;

const ACTION_EVENTS = {
  confirm: Events.BOOKING_CONFIRMED,
  checkIn: Events.BOOKING_CHECKED_IN,
  complete: Events.BOOKING_COMPLETED,
  cancel: Events.BOOKING_CANCELLED,
};

/**
 * GoF: Facade.
 * Єдина точка входу для сценаріїв бронювання. Приховує взаємодію
 * репозиторіїв, BookingBuilder (Builder), стратегій ціни (Strategy),
 * декораторів послуг (Decorator), станів (State) та подій (Observer).
 */
class BookingService {
  constructor({ db, bookingRepository, roomRepository, userRepository, serviceRepository, bonusRepository, eventBus }) {
    this.db = db;
    this.bookings = bookingRepository;
    this.rooms = roomRepository;
    this.users = userRepository;
    this.services = serviceRepository;
    this.bonuses = bonusRepository;
    this.events = eventBus;
  }

  async #isRegular(userId) {
    return (await this.users.countCompletedBookings(userId)) >= config.business.regularClientMinBookings;
  }

  /** Розрахунок вартості (попередній перегляд, без збереження). */
  async quote(userId, input) {
    const [user, room, services, isRegularClient] = await Promise.all([
      userId ? this.users.findById(userId) : { id: null, bonus_balance: 0 },
      this.rooms.findById(input.roomId),
      this.services.findByIds(input.serviceIds),
      userId ? this.#isRegular(userId) : false,
    ]);
    if (!room) throw HttpError.notFound('Номер не знайдено');
    const draft = new BookingBuilder()
      .forClient(user, { isRegularClient })
      .forRoom(room)
      .withDates(input.checkIn, input.checkOut)
      .withGuests(input.guests)
      .withServices(services)
      .useBonuses(input.bonusToUse)
      .withComment(input.comment)
      .build();
    const available = await this.rooms.isAvailable(room.id, draft.checkIn, draft.checkOut);
    return { ...draft, available, isRegularClient };
  }

  /** Створення бронювання (транзакція: перевірка доступності + запис + списання бонусів). */
  async create(user, input) {
    const draft = await this.quote(user.id, input);
    const id = await this.db.transaction(async (tx) => {
      if (!(await this.rooms.isAvailable(draft.roomId, draft.checkIn, draft.checkOut, null, tx))) {
        throw new DomainError('На жаль, номер уже зайнятий на обрані дати');
      }
      const bookingId = await this.bookings.create(draft, tx);
      if (draft.bonusUsed > 0) {
        await this.bonuses.add(user.id, bookingId, draft.bonusUsed, 'spend', `Оплата бонусами бронювання №${bookingId}`, tx);
      }
      return bookingId;
    });
    const booking = await this.bookings.findById(id);
    await this.events.publish(Events.BOOKING_CREATED, { booking, actor: user });
    return booking;
  }

  listForUser(userId) { return this.bookings.findByUser(userId); }

  async #getOwned(user, id) {
    const booking = await this.bookings.findById(id);
    if (!booking) throw HttpError.notFound('Бронювання не знайдено');
    if (user.role !== 'admin' && booking.user_id !== user.id) throw HttpError.forbidden();
    return booking;
  }

  /** Зміна статусу через патерн State. */
  async #transition(actor, booking, action) {
    const next = booking.apply(action); // кине DomainError, якщо перехід заборонено
    await this.bookings.updateStatus(booking.id, next);
    const updated = await this.bookings.findById(booking.id);
    await this.events.publish(ACTION_EVENTS[action], { booking: updated, actor });
    return this.bookings.findById(booking.id);
  }

  /** Скасування клієнтом — лише якщо до заїзду не менше днів, ніж дозволяє категорія номера. */
  async cancelByClient(user, id) {
    const booking = await this.#getOwned(user, id);
    const room = await this.rooms.findById(booking.room_id);
    const daysLeft = nightsBetween(today(), booking.check_in);
    if (daysLeft < room.freeCancellationDays) {
      throw new DomainError(
        `Самостійне скасування можливе не пізніше ніж за ${room.freeCancellationDays} дн. до заїзду. Зверніться до адміністратора.`);
    }
    return this.#transition(user, booking, 'cancel');
  }

  /** Продовження перебування: нова дата виїзду, перерахунок вартості. */
  async extend(user, id, newCheckOut) {
    const booking = await this.#getOwned(user, id);
    if (!booking.canExtend()) throw new DomainError(`Бронювання у статусі «${booking.statusLabel}» не можна продовжити`);
    if (!newCheckOut || newCheckOut <= booking.check_out) {
      throw new DomainError('Нова дата виїзду має бути пізніше поточної', 400);
    }
    const [room, services, client, isRegularClient] = await Promise.all([
      this.rooms.findById(booking.room_id),
      this.services.findByIds(booking.services.map((s) => s.id)),
      this.users.findById(booking.user_id),
      this.#isRegular(booking.user_id),
    ]);
    const draft = new BookingBuilder()
      .forClient({ ...client, bonus_balance: booking.bonus_used }, { isRegularClient })
      .forRoom(room)
      .withDates(booking.check_in, newCheckOut)
      .withGuests(booking.guests)
      .withServices(services)
      .useBonuses(booking.bonus_used)
      .allowPastDates()
      .build();

    await this.db.transaction(async (tx) => {
      if (!(await this.rooms.isAvailable(room.id, booking.check_out, newCheckOut, booking.id, tx))) {
        throw new DomainError('Номер зайнятий на частину нових дат — продовження неможливе');
      }
      await this.bookings.updateStay(booking.id, { ...draft, totalPrice: draft.totalPrice }, tx);
      await this.bookings.replaceServices(booking.id, draft.services, tx);
    });
    const updated = await this.bookings.findById(booking.id);
    await this.events.publish(Events.BOOKING_EXTENDED, { booking: updated, actor: user });
    return updated;
  }

  // ---------- адміністратор ----------
  listAll(filters) { return this.bookings.findAll(filters); }

  async changeStatus(admin, id, action) {
    if (!ACTION_EVENTS[action]) throw HttpError.badRequest('Невідома дія');
    const booking = await this.#getOwned(admin, id);
    return this.#transition(admin, booking, action);
  }
}

module.exports = BookingService;
