'use strict';
const { today } = require('../../utils/dates');

/**
 * GoF: Template Method.
 * generate() задає незмінний алгоритм побудови звіту:
 *   1) normalizeParams → 2) fetchData → 3) process → 4) summarize → 5) chart → результат.
 * Підкласи перевизначають лише окремі кроки (дані, обробка, підсумки, графік).
 */
class ReportTemplate {
  constructor(db) { this.db = db; }

  get type() { throw new Error('not implemented'); }
  get title() { throw new Error('not implemented'); }
  /** Колонки таблиці: [{key, label}] */
  get columns() { throw new Error('not implemented'); }

  // ---- кроки, які можна перевизначати (hooks) ----
  normalizeParams(params) {
    const t = today();
    return {
      from: params.from || `${t.slice(0, 7)}-01`,
      to: params.to || t,
    };
  }
  // eslint-disable-next-line no-unused-vars
  async fetchData(params) { throw new Error('not implemented'); }
  process(rows) { return rows; }
  summarize() { return {}; }
  chart() { return null; }

  // ---- шаблонний метод (не перевизначається) ----
  async generate(rawParams = {}) {
    const params = this.normalizeParams(rawParams);
    const raw = await this.fetchData(params);
    const rows = this.process(raw, params);
    return {
      type: this.type,
      title: this.title,
      generatedAt: new Date().toISOString(),
      params,
      columns: this.columns,
      rows,
      summary: this.summarize(rows, params),
      chart: this.chart(rows, params),
    };
  }

  /** Експорт результату у CSV (роздільник «;» — коректно відкривається в Excel). */
  static toCsv(report) {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = report.columns.map((c) => esc(c.label)).join(';');
    const body = report.rows.map((r) => report.columns.map((c) => esc(r[c.key])).join(';'));
    return '﻿' + [head, ...body].join('\r\n');
  }
}

module.exports = ReportTemplate;
