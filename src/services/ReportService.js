'use strict';
const HttpError = require('../utils/HttpError');
const ReportTemplate = require('../domain/reports/ReportTemplate');

/** Генерація звітів для адміністрації (делегує конкретним шаблонним звітам). */
class ReportService {
  constructor({ reportRegistry }) {
    this.registry = reportRegistry;
  }

  list() {
    return [...this.registry.values()].map((r) => ({ type: r.type, title: r.title }));
  }

  async generate(type, params) {
    const report = this.registry.get(type);
    if (!report) throw HttpError.notFound(`Звіт «${type}» не існує`);
    return report.generate(params);
  }

  async generateCsv(type, params) {
    return ReportTemplate.toCsv(await this.generate(type, params));
  }
}

module.exports = ReportService;
