'use strict';
/**
 * Composition Root — збирання залежностей (Dependency Injection вручну).
 * Усі класи отримують залежності через конструктор (DIP), тому їх легко
 * тестувати та замінювати реалізації.
 */
const Database = require('./db/Database');
const EventBus = require('./domain/events/EventBus');
const BonusObserver = require('./domain/events/observers/BonusObserver');
const NotificationObserver = require('./domain/events/observers/NotificationObserver');
const AuditLogObserver = require('./domain/events/observers/AuditLogObserver');
const { createReportRegistry } = require('./domain/reports/ReportRegistry');

const UserRepository = require('./repositories/UserRepository');
const RoomRepository = require('./repositories/RoomRepository');
const CategoryRepository = require('./repositories/CategoryRepository');
const AmenityRepository = require('./repositories/AmenityRepository');
const ServiceRepository = require('./repositories/ServiceRepository');
const BookingRepository = require('./repositories/BookingRepository');
const BonusRepository = require('./repositories/BonusRepository');
const NotificationRepository = require('./repositories/NotificationRepository');

const AuthService = require('./services/AuthService');
const CatalogService = require('./services/CatalogService');
const BookingService = require('./services/BookingService');
const ProfileService = require('./services/ProfileService');
const AdminService = require('./services/AdminService');
const ReportService = require('./services/ReportService');

const AuthController = require('./controllers/AuthController');
const CatalogController = require('./controllers/CatalogController');
const BookingController = require('./controllers/BookingController');
const ProfileController = require('./controllers/ProfileController');
const AdminController = require('./controllers/AdminController');

function buildContainer(db = Database.getInstance()) {
  const c = { db };

  // репозиторії
  c.userRepository = new UserRepository(db);
  c.roomRepository = new RoomRepository(db);
  c.categoryRepository = new CategoryRepository(db);
  c.amenityRepository = new AmenityRepository(db);
  c.serviceRepository = new ServiceRepository(db);
  c.bookingRepository = new BookingRepository(db);
  c.bonusRepository = new BonusRepository(db);
  c.notificationRepository = new NotificationRepository(db);

  // Observer: шина подій + підписники
  c.eventBus = new EventBus();
  c.eventBus.subscribe([EventBus.Events.BOOKING_COMPLETED, EventBus.Events.BOOKING_CANCELLED], new BonusObserver(c));
  c.eventBus.subscribe('*', new NotificationObserver(c));
  c.eventBus.subscribe('*', new AuditLogObserver());

  // Template Method: звіти
  c.reportRegistry = createReportRegistry(db);

  // сервіси
  c.authService = new AuthService(c);
  c.catalogService = new CatalogService(c);
  c.bookingService = new BookingService(c);
  c.profileService = new ProfileService(c);
  c.adminService = new AdminService(c);
  c.reportService = new ReportService(c);

  // контролери
  c.authController = new AuthController(c);
  c.catalogController = new CatalogController(c);
  c.bookingController = new BookingController(c);
  c.profileController = new ProfileController(c);
  c.adminController = new AdminController(c);

  return c;
}

module.exports = { buildContainer };
