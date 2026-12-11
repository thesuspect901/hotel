'use strict';
const path = require('path');
const express = require('express');
const { buildContainer } = require('./container');
const { createRouter } = require('./routes');
const { errorHandler, notFound } = require('./middleware/errorHandler');

/** Створення Express-застосунку: REST API + статичний фронтенд. */
function createApp(container = buildContainer()) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
  app.use('/api', createRouter(container));
  app.use('/api', notFound);

  app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
