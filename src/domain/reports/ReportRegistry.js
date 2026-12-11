'use strict';
const OccupancyReport = require('./OccupancyReport');
const RevenueReport = require('./RevenueReport');
const CategoryPopularityReport = require('./CategoryPopularityReport');
const RegularClientsReport = require('./RegularClientsReport');

/** Реєстр доступних звітів (тип → екземпляр шаблонного звіту). */
function createReportRegistry(db) {
  const reports = [
    new OccupancyReport(db),
    new RevenueReport(db),
    new CategoryPopularityReport(db),
    new RegularClientsReport(db),
  ];
  return new Map(reports.map((r) => [r.type, r]));
}

module.exports = { createReportRegistry };
