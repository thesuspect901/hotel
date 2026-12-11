-- =============================================================
--  Система управління готелем — схема бази даних (MySQL 8+)
-- =============================================================
DROP DATABASE IF EXISTS hotel_db;
CREATE DATABASE hotel_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE hotel_db;

-- Користувачі (клієнти та адміністратори)
CREATE TABLE users (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  full_name      VARCHAR(120) NOT NULL,
  email          VARCHAR(120) NOT NULL UNIQUE,
  phone          VARCHAR(30),
  password_hash  VARCHAR(255) NOT NULL,
  role           ENUM('client','admin') NOT NULL DEFAULT 'client',
  bonus_balance  INT NOT NULL DEFAULT 0,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Категорії номерів (економ, стандарт, люкс)
CREATE TABLE room_categories (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  code         VARCHAR(20) NOT NULL UNIQUE,
  name         VARCHAR(60) NOT NULL,
  description  TEXT
) ENGINE=InnoDB;

-- Номери
CREATE TABLE rooms (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  number           VARCHAR(10) NOT NULL UNIQUE,
  category_id      INT NOT NULL,
  title            VARCHAR(120) NOT NULL,
  description      TEXT,
  price_per_night  DECIMAL(10,2) NOT NULL,
  capacity         TINYINT NOT NULL DEFAULT 2,
  floor            TINYINT NOT NULL DEFAULT 1,
  area_m2          SMALLINT,
  image_url        VARCHAR(255),
  is_active        TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_rooms_category FOREIGN KEY (category_id) REFERENCES room_categories(id)
) ENGINE=InnoDB;

-- Зручності (Wi-Fi, кондиціонер, балкон ...)
CREATE TABLE amenities (
  id    INT AUTO_INCREMENT PRIMARY KEY,
  code  VARCHAR(30) NOT NULL UNIQUE,
  name  VARCHAR(60) NOT NULL,
  icon  VARCHAR(10)
) ENGINE=InnoDB;

CREATE TABLE room_amenities (
  room_id     INT NOT NULL,
  amenity_id  INT NOT NULL,
  PRIMARY KEY (room_id, amenity_id),
  CONSTRAINT fk_ra_room    FOREIGN KEY (room_id)    REFERENCES rooms(id)     ON DELETE CASCADE,
  CONSTRAINT fk_ra_amenity FOREIGN KEY (amenity_id) REFERENCES amenities(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Додаткові послуги (харчування, трансфер, SPA ...)
CREATE TABLE services (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  code          VARCHAR(30) NOT NULL UNIQUE,
  kind          ENUM('meal','transfer','spa','other') NOT NULL DEFAULT 'other',
  name          VARCHAR(80) NOT NULL,
  description   TEXT,
  price         DECIMAL(10,2) NOT NULL,
  pricing_type  ENUM('per_stay','per_night','per_person_night','per_person') NOT NULL DEFAULT 'per_stay',
  is_active     TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

-- Бронювання
CREATE TABLE bookings (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  user_id        INT NOT NULL,
  room_id        INT NOT NULL,
  check_in       DATE NOT NULL,
  check_out      DATE NOT NULL,
  guests         TINYINT NOT NULL DEFAULT 1,
  status         ENUM('pending','confirmed','checked_in','completed','cancelled') NOT NULL DEFAULT 'pending',
  pricing_strategy VARCHAR(30) NOT NULL DEFAULT 'standard',
  room_cost      DECIMAL(10,2) NOT NULL DEFAULT 0,
  services_cost  DECIMAL(10,2) NOT NULL DEFAULT 0,
  discount       DECIMAL(10,2) NOT NULL DEFAULT 0,
  bonus_used     INT NOT NULL DEFAULT 0,
  total_price    DECIMAL(10,2) NOT NULL DEFAULT 0,
  bonus_earned   INT NOT NULL DEFAULT 0,
  comment        VARCHAR(255),
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_b_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_b_room FOREIGN KEY (room_id) REFERENCES rooms(id),
  CONSTRAINT chk_dates CHECK (check_out > check_in),
  INDEX idx_b_room_dates (room_id, check_in, check_out),
  INDEX idx_b_status (status)
) ENGINE=InnoDB;

-- Обрані додаткові послуги в бронюванні
CREATE TABLE booking_services (
  booking_id  INT NOT NULL,
  service_id  INT NOT NULL,
  price       DECIMAL(10,2) NOT NULL,
  PRIMARY KEY (booking_id, service_id),
  CONSTRAINT fk_bs_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_bs_service FOREIGN KEY (service_id) REFERENCES services(id)
) ENGINE=InnoDB;

-- Рух бонусів
CREATE TABLE bonus_transactions (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  user_id      INT NOT NULL,
  booking_id   INT,
  amount       INT NOT NULL,
  type         ENUM('earn','spend','refund','revert') NOT NULL,
  description  VARCHAR(255),
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bt_user    FOREIGN KEY (user_id)    REFERENCES users(id),
  CONSTRAINT fk_bt_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Сповіщення користувачів
CREATE TABLE notifications (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  message     VARCHAR(255) NOT NULL,
  is_read     TINYINT(1) NOT NULL DEFAULT 0,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_n_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
