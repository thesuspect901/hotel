'use strict';

const DAY = 24 * 60 * 60 * 1000;

/** 'YYYY-MM-DD' -> Date (UTC, щоб уникнути зсувів часових поясів). */
function parseDate(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(str))) return null;
  const d = new Date(`${str}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatDate(d) {
  return d.toISOString().slice(0, 10);
}

function nightsBetween(checkIn, checkOut) {
  return Math.round((parseDate(checkOut) - parseDate(checkIn)) / DAY);
}

/** Перелік дат кожної ночі перебування. */
function eachNight(checkIn, checkOut) {
  const res = [];
  for (let d = parseDate(checkIn); d < parseDate(checkOut); d = new Date(d.getTime() + DAY)) {
    res.push(new Date(d));
  }
  return res;
}

function today() {
  const now = new Date();
  return formatDate(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

function addDays(dateStr, days) {
  return formatDate(new Date(parseDate(dateStr).getTime() + days * DAY));
}

module.exports = { parseDate, formatDate, nightsBetween, eachNight, today, addDays, DAY };
