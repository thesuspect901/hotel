'use strict';
/**
 * Ініціалізація БД: створює схему (schema.sql) і заповнює демонстраційними даними.
 * Запуск: npm run db:init
 *
 * Бронювання генеруються через ті самі доменні класи (RoomFactory, BookingBuilder,
 * стратегії та декоратори), що й у застосунку, тому всі суми узгоджені.
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../src/config');
const RoomFactory = require('../src/domain/rooms/RoomFactory');
const BookingBuilder = require('../src/domain/booking/BookingBuilder');
const { hashPassword } = require('../src/utils/password');
const { addDays, today } = require('../src/utils/dates');

// ---------- детермінований генератор випадкових чисел ----------
let seed = 20261117;
function rnd() {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

// ---------- довідкові дані ----------
const CATEGORIES = [
  ['economy', 'Економ', 'Компактні затишні номери з усім необхідним для короткого перебування за доступною ціною.'],
  ['standard', 'Стандарт', 'Просторі номери з сучасним ремонтом, робочою зоною та видом на місто — оптимальний вибір.'],
  ['luxury', 'Люкс', 'Номери підвищеної комфортності з вітальнею. Сніданки та трансфер включені, знижка 20% на SPA.'],
];

const AMENITIES = [
  ['wifi', 'Wi-Fi', '📶'], ['ac', 'Кондиціонер', '❄️'], ['tv', 'Smart TV', '📺'], ['minibar', 'Міні-бар', '🍷'],
  ['balcony', 'Балкон', '🌇'], ['bathtub', 'Ванна', '🛁'], ['safe', 'Сейф', '🔒'], ['kettle', 'Чайник', '☕'],
  ['desk', 'Робочий стіл', '💼'], ['view', 'Панорамний вид', '🏔️'], ['coffee', 'Кавомашина', '☕'], ['jacuzzi', 'Джакузі', '♨️'],
];

// [номер, категорія, назва, ціна, місць, поверх, площа, зручності, опис]
const ROOMS = [
  ['101', 'economy', 'Економ одномісний', 1100, 1, 1, 14, ['wifi', 'tv', 'kettle'],
    'Компактний номер з односпальним ліжком, душовою кабіною та робочим місцем. Ідеальний для ділових поїздок.'],
  ['102', 'economy', 'Економ двомісний', 1350, 2, 1, 17, ['wifi', 'tv', 'kettle', 'ac'],
    'Затишний номер з двоспальним ліжком або двома окремими ліжками, кондиціонером та чайним набором.'],
  ['103', 'economy', 'Економ з видом у двір', 1250, 2, 1, 16, ['wifi', 'tv', 'kettle'],
    'Тихий номер з вікнами у внутрішній дворик — для тих, хто цінує спокій.'],
  ['104', 'economy', 'Економ сімейний', 1600, 3, 1, 20, ['wifi', 'tv', 'kettle', 'ac'],
    'Номер для невеликої сім\'ї: двоспальне ліжко та додаткове односпальне.'],
  ['201', 'standard', 'Стандарт Double', 2100, 2, 2, 24, ['wifi', 'tv', 'ac', 'minibar', 'safe', 'desk'],
    'Просторий номер з ліжком king-size, робочою зоною, міні-баром та сейфом.'],
  ['202', 'standard', 'Стандарт Twin', 2000, 2, 2, 24, ['wifi', 'tv', 'ac', 'safe', 'desk', 'kettle'],
    'Номер з двома окремими ліжками — зручно для колег чи друзів.'],
  ['203', 'standard', 'Стандарт з балконом', 2450, 2, 2, 26, ['wifi', 'tv', 'ac', 'minibar', 'balcony', 'safe'],
    'Номер з власним балконом і видом на старе місто.'],
  ['204', 'standard', 'Стандарт Family', 2700, 4, 2, 32, ['wifi', 'tv', 'ac', 'minibar', 'safe', 'bathtub'],
    'Сімейний номер з двоспальним ліжком і розкладним диваном, ванна кімната з ванною.'],
  ['205', 'standard', 'Стандарт Comfort', 2300, 3, 2, 28, ['wifi', 'tv', 'ac', 'kettle', 'desk', 'bathtub'],
    'Покращений стандарт з ванною та додатковим місцем.'],
  ['301', 'luxury', 'Junior Suite', 4300, 2, 3, 38, ['wifi', 'tv', 'ac', 'minibar', 'safe', 'bathtub', 'coffee', 'view'],
    'Напівлюкс з вітальнею, кавомашиною та панорамним видом на місто.'],
  ['302', 'luxury', 'Suite з джакузі', 5600, 3, 3, 46, ['wifi', 'tv', 'ac', 'minibar', 'safe', 'jacuzzi', 'coffee', 'balcony'],
    'Двокімнатний люкс із джакузі, балконом та окремою вітальнею.'],
  ['303', 'luxury', 'Президентський люкс', 7900, 4, 3, 70, ['wifi', 'tv', 'ac', 'minibar', 'safe', 'jacuzzi', 'coffee', 'view', 'balcony', 'desk'],
    'Найкращий номер готелю: дві спальні, кабінет, вітальня, тераса з панорамним видом.'],
];

// [код, вид, назва, опис, ціна, тарифікація]
const SERVICES = [
  ['breakfast', 'meal', 'Сніданок «шведський стіл»', 'Щоденний сніданок у ресторані готелю з 7:00 до 10:30', 280, 'per_person_night'],
  ['half_board', 'meal', 'Напівпансіон', 'Сніданок і вечеря в ресторані готелю', 650, 'per_person_night'],
  ['airport_transfer', 'transfer', 'Трансфер з аеропорту', 'Зустріч в аеропорту та доставка до готелю (до 4 гостей)', 900, 'per_stay'],
  ['station_transfer', 'transfer', 'Трансфер з вокзалу', 'Зустріч на залізничному вокзалі (до 4 гостей)', 500, 'per_stay'],
  ['spa_day', 'spa', 'SPA-день', 'Басейн, сауна, хамам та зона релаксу — на весь день', 1100, 'per_person'],
  ['massage', 'spa', 'Релакс-масаж 60 хв', 'Класичний масаж від сертифікованого майстра', 950, 'per_person'],
  ['parking', 'other', 'Паркування', 'Охоронюваний підземний паркінг', 150, 'per_night'],
  ['late_checkout', 'other', 'Пізній виїзд до 18:00', 'Продовження перебування до 18:00 у день виїзду', 450, 'per_stay'],
];

const CLIENTS = [
  ['Олена Коваленко', 'client@hotel.ua', '+380671112233'],
  ['Андрій Шевчук', 'andriy.shevchuk@gmail.com', '+380501234567'],
  ['Марія Бондаренко', 'maria.bondarenko@ukr.net', '+380937654321'],
  ['Тарас Мельник', 'taras.melnyk@gmail.com', '+380661239876'],
  ['Ірина Ткаченко', 'iryna.tkachenko@gmail.com', '+380972223344'],
  ['Дмитро Кравчук', 'd.kravchuk@outlook.com', '+380631117788'],
  ['Наталія Олійник', 'natalia.oliinyk@ukr.net', '+380955556677'],
  ['Сергій Поліщук', 'serhii.polishchuk@gmail.com', '+380689990011'],
  ['Юлія Лисенко', 'yulia.lysenko@gmail.com', '+380503334455'],
  ['Віктор Гнатюк', 'viktor.hnatiuk@ukr.net', '+380674445566'],
  ['Оксана Савчук', 'oksana.savchuk@gmail.com', '+380936667788'],
  ['Роман Литвин', 'roman.lytvyn@gmail.com', '+380997778899'],
  ['Катерина Мороз', 'kateryna.moroz@ukr.net', '+380638889900'],
  ['Богдан Руденко', 'bohdan.rudenko@gmail.com', '+380661110022'],
  ['Анна Захарченко', 'anna.zakharchenko@gmail.com', '+380502221133'],
];
// додаткові імена для разових гостей
const FIRST = ['Олександр', 'Ольга', 'Максим', 'Софія', 'Іван', 'Вікторія', 'Назар', 'Христина', 'Остап', 'Дарина', 'Михайло', 'Аліна',
  'Юрій', 'Тетяна', 'Петро', 'Людмила', 'Степан', 'Ганна', 'Василь', 'Мирослава', 'Ярослав', 'Іванна', 'Денис', 'Зоряна', 'Артем', 'Лілія'];
const LAST = ['Іваненко', 'Петренко', 'Сидорчук', 'Гуменюк', 'Романишин', 'Кузьменко', 'Онищук', 'Козак', 'Федорів', 'Бойко', 'Ковальчук',
  'Демченко', 'Вовк', 'Марченко', 'Пилипчук', 'Яковенко', 'Дмитрук', 'Гаврилюк', 'Левченко', 'Савченко', 'Остапчук', 'Білик', 'Кравець'];
const TR = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l',
  м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia', '’': '' };
const translit = (s) => s.toLowerCase().split('').map((ch) => TR[ch] ?? ch).join('');
const REGULAR_EXTRA = 10; // скільки «постійних» клієнтів згенерувати додатково до списку CLIENTS
const ONE_TIME_SHARE = 0.65; // частка бронювань від разових гостей

async function run() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  const root = await mysql.createConnection({
    host: config.db.host, port: config.db.port, user: config.db.user, password: config.db.password,
    multipleStatements: true,
  });
  console.log('▶ Створення схеми бази даних...');
  await root.query(schema.replace(/hotel_db/g, config.db.database));
  await root.end();

  const db = await mysql.createConnection({ ...config.db, dateStrings: true, decimalNumbers: true });
  const q = async (sql, params) => (await db.query(sql, params))[0];

  console.log('▶ Довідники...');
  for (const c of CATEGORIES) await q('INSERT INTO room_categories (code, name, description) VALUES (?, ?, ?)', c);
  const cats = Object.fromEntries((await q('SELECT id, code FROM room_categories')).map((r) => [r.code, r.id]));
  for (const a of AMENITIES) await q('INSERT INTO amenities (code, name, icon) VALUES (?, ?, ?)', a);
  const amen = Object.fromEntries((await q('SELECT id, code FROM amenities')).map((r) => [r.code, r.id]));
  for (const s of SERVICES) {
    await q('INSERT INTO services (code, kind, name, description, price, pricing_type) VALUES (?, ?, ?, ?, ?, ?)', s);
  }
  const services = await q('SELECT * FROM services');

  console.log('▶ Номери...');
  const imgCounter = {};
  for (const [number, cat, title, price, cap, floor, area, am, descr] of ROOMS) {
    imgCounter[cat] = (imgCounter[cat] || 0) + 1;
    const res = await q(
      `INSERT INTO rooms (number, category_id, title, description, price_per_night, capacity, floor, area_m2, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [number, cats[cat], title, descr, price, cap, floor, area, `/img/rooms/${cat}-${imgCounter[cat]}.svg`]);
    await q('INSERT INTO room_amenities (room_id, amenity_id) VALUES ?', [am.map((a) => [res.insertId, amen[a]])]);
  }
  const rooms = (await q(`SELECT r.*, c.code AS category_code, c.name AS category_name
                            FROM rooms r JOIN room_categories c ON c.id = r.category_id ORDER BY r.number`))
    .map((r) => RoomFactory.create(r));

  console.log('▶ Користувачі...');
  await q('INSERT INTO users (full_name, email, phone, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    ['Адміністратор Готелю', 'admin@hotel.ua', '+380322000000', hashPassword('admin123'), 'admin', '2025-12-01 09:00:00']);
  const clientIds = [];
  for (const [i, [name, email, phone]] of CLIENTS.entries()) {
    const res = await q('INSERT INTO users (full_name, email, phone, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
      [name, email, phone, hashPassword(i === 0 ? 'client123' : 'password123'), `2025-12-${String(int(2, 28)).padStart(2, '0')} 12:00:00`]);
    clientIds.push(res.insertId);
  }
  // додаткові постійні клієнти
  const used = new Set(CLIENTS.map((c) => c[0]));
  const guestHash = hashPassword('password123'); // один хеш для всіх демо-гостей — швидша генерація
  const makeGuest = async (n) => {
    let name;
    do { name = `${pick(FIRST)} ${pick(LAST)}`; } while (used.has(name));
    used.add(name);
    const [first, last] = name.split(' ');
    const res = await q('INSERT INTO users (full_name, email, phone, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
      [name, `${translit(first)}.${translit(last)}${n}@gmail.com`, `+38067${String(1000000 + int(0, 8999999))}`,
        guestHash, '2026-01-01 10:00:00']);
    return res.insertId;
  };
  for (let i = 0; i < REGULAR_EXTRA; i += 1) clientIds.push(await makeGuest(i));
  // ваги: демо-клієнт і частина постійних бронюють частіше
  const weighted = clientIds.flatMap((id, i) => Array(i === 0 ? 3 : i < 6 ? 3 : 2).fill(id));
  const balances = {};
  const completedCount = {};
  let guestNo = 100;
  const nextUser = async () => {
    if (rnd() < ONE_TIME_SHARE) {
      const id = await makeGuest(guestNo += 1);
      clientIds.push(id);
      return id;
    }
    return pick(weighted);
  };

  console.log('▶ Історія бронювань...');
  const now = today();
  const horizon = addDays(now, 75);
  const builder = new BookingBuilder();
  let total = 0;

  for (const room of rooms) {
    let day = addDays('2026-01-02', int(0, 5));
    while (day < horizon) {
      const month = Number(day.slice(5, 7));
      const highSeason = month >= 6 && month <= 8;
      const isFuture = day > now;
      // у високий сезон та для дешевших номерів — менші проміжки між гостями
      const gap = isFuture ? int(2, 12) : highSeason ? int(0, 3) : int(1, room.categoryCode === 'luxury' ? 9 : 6);
      const checkIn = addDays(day, gap);
      const nights = rnd() < 0.08 ? int(7, 10) : int(1, 5);
      const checkOut = addDays(checkIn, nights);
      if (checkIn >= horizon) break;

      const userId = await nextUser();
      balances[userId] ??= 0;
      completedCount[userId] ??= 0;
      const guests = int(1, room.capacity);
      const chosen = services.filter((s) => rnd() < ({ meal: 0.45, transfer: 0.2, spa: 0.15, other: 0.15 })[s.kind]);
      // не більше однієї послуги харчування
      const meals = chosen.filter((s) => s.kind === 'meal');
      const selected = chosen.filter((s) => s.kind !== 'meal').concat(meals.slice(0, 1));
      const useBonus = balances[userId] > 0 && rnd() < 0.3 ? balances[userId] : 0;

      const draft = builder
        .forClient({ id: userId, bonus_balance: balances[userId] }, { isRegularClient: completedCount[userId] >= 3 })
        .forRoom(room).withDates(checkIn, checkOut).withGuests(guests)
        .withServices(selected).useBonuses(useBonus).allowPastDates().build();

      let status;
      if (checkOut <= now) status = rnd() < 0.09 ? 'cancelled' : 'completed';
      else if (checkIn <= now) status = 'checked_in';
      else status = addDays(now, 21) > checkIn ? (rnd() < 0.8 ? 'confirmed' : 'pending') : (rnd() < 0.55 ? 'confirmed' : 'pending');

      const createdAt = `${addDays(checkIn, -int(3, 35))} ${String(int(8, 22)).padStart(2, '0')}:${String(int(0, 59)).padStart(2, '0')}:00`;
      const res = await q(
        `INSERT INTO bookings (user_id, room_id, check_in, check_out, guests, status, pricing_strategy, room_cost,
                               services_cost, discount, bonus_used, total_price, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, room.id, checkIn, checkOut, guests, status, draft.pricingStrategy, draft.roomCost,
          draft.servicesCost, draft.discount, draft.bonusUsed, draft.totalPrice, createdAt, createdAt]);
      const bookingId = res.insertId;
      if (draft.services.length) {
        await q('INSERT INTO booking_services (booking_id, service_id, price) VALUES ?',
          [draft.services.map((s) => [bookingId, s.serviceId, s.price])]);
      }
      if (draft.bonusUsed > 0) {
        await q('INSERT INTO bonus_transactions (user_id, booking_id, amount, type, description, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          [userId, bookingId, -draft.bonusUsed, 'spend', `Оплата бонусами бронювання №${bookingId}`, createdAt]);
        if (status === 'cancelled') {
          await q('INSERT INTO bonus_transactions (user_id, booking_id, amount, type, description, created_at) VALUES (?, ?, ?, ?, ?, ?)',
            [userId, bookingId, draft.bonusUsed, 'refund', `Повернення бонусів за скасоване бронювання №${bookingId}`, `${addDays(checkIn, -1)} 10:00:00`]);
        } else {
          balances[userId] -= draft.bonusUsed;
        }
      }
      if (status === 'completed') {
        completedCount[userId] += 1;
        const earned = Math.floor(draft.totalPrice * room.bonusRate);
        balances[userId] += earned;
        await q('UPDATE bookings SET bonus_earned = ? WHERE id = ?', [earned, bookingId]);
        await q('INSERT INTO bonus_transactions (user_id, booking_id, amount, type, description, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          [userId, bookingId, earned, 'earn', `Нараховано ${Math.round(room.bonusRate * 100)}% за бронювання №${bookingId}`, `${checkOut} 12:00:00`]);
      }
      total += 1;
      day = checkOut;
    }
  }
  for (const [id, bal] of Object.entries(balances)) {
    await q('UPDATE users SET bonus_balance = ? WHERE id = ?', [Math.max(0, bal), id]);
  }

  // сповіщення для демо-клієнта
  const demo = clientIds[0];
  const demoBookings = await q('SELECT id, check_in, check_out, status FROM bookings WHERE user_id = ? ORDER BY check_in DESC LIMIT 4', [demo]);
  for (const b of demoBookings.reverse()) {
    const msg = {
      completed: `Дякуємо, що обрали наш готель! Бронювання №${b.id} завершено, бонуси нараховано.`,
      confirmed: `Бронювання №${b.id} підтверджено адміністрацією. Чекаємо на вас ${b.check_in}!`,
      pending: `Бронювання №${b.id} створено (${b.check_in} — ${b.check_out}). Очікуйте підтвердження.`,
      checked_in: `Ласкаво просимо! Ви заселені за бронюванням №${b.id}.`,
      cancelled: `Бронювання №${b.id} скасовано.`,
    }[b.status];
    await q('INSERT INTO notifications (user_id, message, is_read) VALUES (?, ?, ?)', [demo, msg, b.status === 'completed' ? 1 : 0]);
  }

  await db.end();
  console.log(`✅ Готово: ${rooms.length} номерів, ${clientIds.length} клієнтів, ${total} бронювань.`);
  console.log('   Адміністратор: admin@hotel.ua / admin123');
  console.log('   Клієнт:        client@hotel.ua / client123');
}

run().catch((err) => {
  console.error('❌ Помилка ініціалізації БД:', err.message);
  process.exit(1);
});
