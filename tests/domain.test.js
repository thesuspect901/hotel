'use strict';
/**
 * Модульні тести доменного шару (без БД): node --test tests/
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const RoomFactory = require('../src/domain/rooms/RoomFactory');
const LuxuryRoom = require('../src/domain/rooms/LuxuryRoom');
const EconomyRoom = require('../src/domain/rooms/EconomyRoom');
const PricingStrategyResolver = require('../src/domain/pricing/PricingStrategyResolver');
const BookingBuilder = require('../src/domain/booking/BookingBuilder');
const Booking = require('../src/domain/booking/Booking');
const EventBus = require('../src/domain/events/EventBus');
const RevenueReport = require('../src/domain/reports/RevenueReport');
const ReportTemplate = require('../src/domain/reports/ReportTemplate');
const DomainError = require('../src/utils/DomainError');

const roomRow = (code, price = 1000, capacity = 2) => ({
  id: 1, number: '101', category_code: code, category_name: code, title: 'Test',
  price_per_night: price, capacity, floor: 1, is_active: 1,
});
const services = [
  { id: 1, code: 'breakfast', kind: 'meal', name: 'Сніданок', price: 300, pricing_type: 'per_person_night' },
  { id: 2, code: 'transfer', kind: 'transfer', name: 'Трансфер', price: 800, pricing_type: 'per_stay' },
  { id: 3, code: 'spa', kind: 'spa', name: 'SPA', price: 1000, pricing_type: 'per_person' },
];

test('Factory Method: створює підклас за категорією', () => {
  assert.ok(RoomFactory.create(roomRow('luxury')) instanceof LuxuryRoom);
  assert.ok(RoomFactory.create(roomRow('economy')) instanceof EconomyRoom);
  assert.equal(RoomFactory.create(roomRow('luxury')).bonusRate, 0.07);
});

test('Strategy: вибір стратегії за тривалістю та лояльністю', () => {
  const r = new PricingStrategyResolver();
  assert.equal(r.resolve({ nights: 3, isRegularClient: false }).name, 'standard');
  assert.equal(r.resolve({ nights: 3, isRegularClient: true }).name, 'loyalty');
  assert.equal(r.resolve({ nights: 7, isRegularClient: true }).name, 'long_stay');
});

test('Strategy: сезонний та вихідний коефіцієнти', () => {
  const room = RoomFactory.create(roomRow('standard', 1000));
  // 2026-11-02 (пн) -> 2026-11-04: дві будні ночі не в сезон
  const calc = new PricingStrategyResolver().byName('standard').calculate(room, '2026-11-02', '2026-11-04');
  assert.equal(calc.roomCost, 2000);
  // п'ятниця 2026-11-06 +10%
  const fri = new PricingStrategyResolver().byName('standard').calculate(room, '2026-11-06', '2026-11-07');
  assert.equal(fri.roomCost, 1100);
});

test('Decorator + Builder: розрахунок з послугами', () => {
  const room = RoomFactory.create(roomRow('standard', 1000, 2));
  const draft = new BookingBuilder()
    .forClient({ id: 1, bonus_balance: 0 })
    .forRoom(room)
    .withDates('2030-11-04', '2030-11-06') // пн-ср
    .withGuests(2)
    .withServices(services)
    .build();
  // сніданок 300*2*2=1200, трансфер 800, spa 1000*2=2000
  assert.equal(draft.servicesCost, 4000);
  assert.equal(draft.totalPrice, draft.roomCost - draft.discount + 4000);
  assert.equal(draft.services.length, 3);
});

test('Decorator: у Люкс харчування та трансфер включені, SPA -20%', () => {
  const room = RoomFactory.create(roomRow('luxury', 3000, 2));
  const draft = new BookingBuilder()
    .forClient({ id: 1, bonus_balance: 0 }).forRoom(room)
    .withDates('2030-11-04', '2030-11-05').withGuests(2).withServices(services).build();
  assert.equal(draft.servicesCost, 1600); // лише SPA 2000 * 0.8
});

test('Builder: бонусами можна сплатити не більше 30%', () => {
  const room = RoomFactory.create(roomRow('standard', 1000));
  const draft = new BookingBuilder()
    .forClient({ id: 1, bonus_balance: 5000 }).forRoom(room)
    .withDates('2030-11-04', '2030-11-06').withGuests(1).useBonuses(5000).build();
  assert.equal(draft.bonusUsed, 600);
  assert.equal(draft.totalPrice, 1400);
});

test('Builder: перевіряє дати та місткість', () => {
  const room = RoomFactory.create(roomRow('economy', 500, 1));
  const b = () => new BookingBuilder().forClient({ id: 1 }).forRoom(room);
  assert.throws(() => b().withDates('2030-11-05', '2030-11-04').build(), DomainError);
  assert.throws(() => b().withDates('2030-11-04', '2030-11-05').withGuests(3).build(), DomainError);
});

test('State: дозволені та заборонені переходи', () => {
  const booking = new Booking({ id: 1, status: 'pending' });
  assert.equal(booking.apply('confirm'), 'confirmed');
  assert.equal(booking.apply('checkIn'), 'checked_in');
  assert.throws(() => booking.apply('cancel'), DomainError);
  assert.equal(booking.apply('complete'), 'completed');
  assert.equal(booking.canExtend(), false);
  assert.doesNotThrow(() => JSON.stringify(booking));
});

test('Observer: підписники отримують події', async () => {
  const bus = new EventBus();
  const got = [];
  bus.subscribe('*', { update: async (e) => got.push(`all:${e}`) });
  bus.subscribe('booking.created', { update: async (e) => got.push(`one:${e}`) });
  await bus.publish('booking.created', { booking: { id: 1 } });
  assert.deepEqual(got.sort(), ['all:booking.created', 'one:booking.created']);
});

test('Template Method: звіт доходів заповнює 12 місяців', async () => {
  const fakeDb = { query: async () => [{ month: 3, bookings: 2, nights: 5, roomRevenue: 5000, servicesRevenue: 500, bonusPaid: 0, revenue: 5500 }] };
  const report = await new RevenueReport(fakeDb).generate({ year: 2026 });
  assert.equal(report.rows.length, 12);
  assert.equal(report.summary.totalRevenue, 5500);
  assert.equal(report.summary.bestMonth, 'Березень');
  assert.match(ReportTemplate.toCsv(report), /Березень/);
});
