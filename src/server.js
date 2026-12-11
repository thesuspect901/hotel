'use strict';
const config = require('./config');
const Database = require('./db/Database');
const { createApp } = require('./app');

async function main() {
  const db = Database.getInstance();
  try {
    await db.query('SELECT 1');
  } catch (err) {
    console.error('❌ Не вдалося підключитися до MySQL. Перевірте налаштування у файлі .env');
    console.error(`   ${err.code || ''} ${err.message}`);
    process.exit(1);
  }
  createApp().listen(config.port, () => {
    console.log(`🏨 Hotel Management System: http://localhost:${config.port}`);
    console.log(`   Адмін-панель:            http://localhost:${config.port}/admin`);
  });
}

main();
