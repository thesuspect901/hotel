# 🏨 Kashtan Hotel — система управління готелем

Курсова робота з дисципліни **«Документування програмного забезпечення та шаблони проектування»**
(Національний університет «Львівська політехніка»), **проєкт №3 — «Система управління готелем»**.

Веб-додаток дозволяє клієнтам переглядати каталог номерів, бронювати їх онлайн з додатковими послугами
та накопичувати бонуси, а адміністрації — керувати номерами, послугами, бронюваннями та отримувати звіти
щодо завантаженості, фінансових показників і постійних клієнтів.

## Можливості

| Модуль | Функції |
|---|---|
| **Каталог номерів** | категорії «Економ / Стандарт / Люкс», фільтри за ціною, кількістю місць, зручностями та вільними датами, сортування, фото та опис номера |
| **Бронювання** | вибір дат заїзду/виїзду, додаткові послуги (харчування, трансфер, SPA, паркінг…), миттєвий розрахунок вартості з урахуванням сезону, вихідних, тривалості перебування та лояльності, оплата частини суми бонусами |
| **Особистий кабінет** | історія бронювань, скасування та продовження бронювання, бонусний рахунок та історія операцій, сповіщення, редагування профілю |
| **Адмін-панель** | дашборд, керування бронюваннями (підтвердити → заселити → виселити / скасувати), CRUD номерів, послуг, зручностей, категорій, список клієнтів |
| **Звіти** | завантаженість номерів, дохід по місяцях, популярність категорій, постійні клієнти; графіки та експорт у CSV |

## Технології

- **Backend:** Node.js 18+, Express 4, REST API, JWT-автентифікація, `crypto.scrypt` для паролів
- **БД:** MySQL 8 (драйвер `mysql2`)
- **Frontend:** HTML5, CSS3, JavaScript (ES-модулі) без фреймворків, власні SVG-графіки
- **Тести:** вбудований `node:test`
- **Інструменти:** VS Code, MySQL Workbench, draw.io, Git/GitHub

## Архітектура та патерни

Багатошарова архітектура: **Controllers → Services → Domain → Repositories → MySQL**,
залежності збираються в `src/container.js` (Composition Root, Dependency Injection).

| GoF-патерн | Де використано |
|---|---|
| Singleton | `src/db/Database.js` — єдиний пул з'єднань з MySQL |
| Factory Method | `src/domain/rooms/RoomFactory.js` — `EconomyRoom`, `StandardRoom`, `LuxuryRoom` |
| Strategy | `src/domain/pricing/*` — стандартний тариф, тривале перебування, постійний клієнт |
| Decorator | `src/domain/extras/*` — додаткові послуги «обгортають» вартість проживання |
| Builder | `src/domain/booking/BookingBuilder.js` — покрокове формування бронювання |
| State | `src/domain/booking/states/*` — життєвий цикл бронювання |
| Observer | `src/domain/events/*` — нарахування бонусів, сповіщення, аудит |
| Template Method | `src/domain/reports/*` — алгоритм формування звітів |
| Facade | `src/services/BookingService.js` — єдина точка входу для сценаріїв бронювання |
| Chain of Responsibility | `src/middleware/*` — authenticate → authorize → validate → controller → errorHandler |

Діаграми (Use Case, класів, ER, архітектури, станів, послідовності) — у теці [`docs/diagrams`](docs/diagrams)
(файли `.drawio` відкриваються на [app.diagrams.net](https://app.diagrams.net)).

## Структура проєкту

```
project/
├── database/
│   ├── schema.sql          # схема БД
│   └── init.js             # створення схеми + демо-дані (npm run db:init)
├── docs/
│   ├── diagrams/           # діаграми draw.io та PNG
│   └── screenshots/        # скріншоти інтерфейсу
├── public/                 # фронтенд (HTML, CSS, JS, зображення)
├── src/
│   ├── config/             # конфігурація з .env
│   ├── controllers/        # HTTP-контролери (GRASP Controller)
│   ├── db/Database.js      # Singleton-пул з'єднань
│   ├── domain/             # доменна логіка та GoF-патерни
│   ├── middleware/         # ланцюжок обробників запиту
│   ├── repositories/       # доступ до даних (Repository)
│   ├── routes/             # REST-маршрути
│   ├── services/           # прикладні сервіси (Facade тощо)
│   ├── utils/              # допоміжні функції
│   ├── container.js        # Composition Root (DI)
│   ├── app.js              # Express-застосунок
│   └── server.js           # точка входу
└── tests/                  # модульні тести доменного шару
```

## Розгортання та запуск

### 1. Вимоги
- [Node.js](https://nodejs.org) 18 або новіший (`node -v`)
- [MySQL Server](https://dev.mysql.com/downloads/mysql/) 8.x (запущений сервіс)
- Git

### 2. Клонування та встановлення залежностей
```bash
git clone https://github.com/<ваш-акаунт>/hotel-management-system.git
cd hotel-management-system
npm install
```

### 3. Налаштування підключення до БД
Скопіюйте `.env.example` у `.env` і вкажіть пароль користувача MySQL:
```bash
copy .env.example .env      # Windows
cp .env.example .env        # Linux / macOS
```
```ini
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=ваш_пароль
DB_NAME=hotel_db
JWT_SECRET=будь-який_довгий_рядок
```

### 4. Створення бази даних з демо-даними
```bash
npm run db:init
```
Скрипт створить БД `hotel_db`, таблиці та заповнить їх: 12 номерів, 8 послуг, ~450 клієнтів (з них 25 постійних) і ~650 бронювань
за 2026 рік (дані потрібні для звітів). Альтернативно схему можна виконати вручну в MySQL Workbench
(`database/schema.sql`), але демо-дані створюються лише скриптом.

### 5. Запуск
```bash
npm start          # або npm run dev — з автоперезапуском
```
Відкрийте <http://localhost:3000>.

| Роль | Логін | Пароль |
|---|---|---|
| Клієнт | `client@hotel.ua` | `client123` |
| Адміністратор | `admin@hotel.ua` | `admin123` |

Адмін-панель: <http://localhost:3000/admin>

### 6. Тести
```bash
npm test
```

## REST API (основні маршрути)

| Метод | Маршрут | Опис | Доступ |
|---|---|---|---|
| POST | `/api/auth/register` | реєстрація | усі |
| POST | `/api/auth/login` | вхід, повертає JWT | усі |
| GET | `/api/rooms` | каталог з фільтрами `category, minPrice, maxPrice, guests, amenities, checkIn, checkOut, sort` | усі |
| GET | `/api/rooms/:id` | картка номера + зайняті дати | усі |
| GET | `/api/catalog/filters` | категорії, зручності, послуги | усі |
| POST | `/api/bookings/quote` | розрахунок вартості | усі |
| POST | `/api/bookings` | створити бронювання | клієнт |
| GET | `/api/bookings/my` | мої бронювання | клієнт |
| POST | `/api/bookings/:id/cancel` | скасувати | клієнт |
| POST | `/api/bookings/:id/extend` | продовжити (`checkOut`) | клієнт |
| GET | `/api/profile`, `/api/profile/bonuses`, `/api/profile/notifications` | кабінет | клієнт |
| GET | `/api/admin/dashboard` | ключові показники | адмін |
| GET/POST/PUT/DELETE | `/api/admin/rooms[/:id]` | керування номерами | адмін |
| GET/POST/PUT | `/api/admin/services[/:id]` | керування послугами | адмін |
| GET | `/api/admin/bookings` | усі бронювання з фільтрами | адмін |
| POST | `/api/admin/bookings/:id/(confirm\|checkIn\|complete\|cancel)` | зміна статусу | адмін |
| GET | `/api/admin/reports/:type` | звіт `occupancy, revenue, categories, regular-clients` (`?format=csv`) | адмін |

## Бізнес-правила

- Ціна ночі: базова ціна номера; високий сезон (червень–серпень, 24.12–07.01) +20 %, ночі п'ятниці та суботи +10 %.
- Знижки: від 7 ночей −10 %, від 14 ночей −15 %; постійний клієнт (від 3 завершених бронювань) −5 %.
- Бонуси після виїзду: Економ 3 %, Стандарт 5 %, Люкс 7 %. 1 бонус = 1 грн, оплатити бонусами можна до 30 % вартості.
- Люкс: сніданки та трансфер включено, SPA зі знижкою 20 %.
- Самостійне скасування: Економ — за 3 дні, Стандарт — за 2 дні, Люкс — за 1 день до заїзду.
