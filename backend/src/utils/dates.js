'use strict';

/** Shared date helpers. All ranges are [start, end) in the server's local timezone. */
const pad = (n) => String(n).padStart(2, '0');

/** '2026-12' -> { start: 2026-12-01T00:00, end: 2027-01-01T00:00 } */
function monthRange(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return { start: new Date(y, m - 1, 1), end: new Date(y, m, 1) };
}

/** Monday-based week containing `date`. */
function weekRange(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = (d.getDay() + 6) % 7; // 0 = Monday
  const start = new Date(d);
  start.setDate(d.getDate() - day);
  const end = new Date(start);
  end.setDate(start.getDate() + 7);
  return { start, end };
}

const toMonthKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
const toDayKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Last `count` month keys, oldest first, ending with the month of `from`. */
function recentMonthKeys(count, from = new Date()) {
  const keys = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    keys.push(toMonthKey(new Date(from.getFullYear(), from.getMonth() - i, 1)));
  }
  return keys;
}

module.exports = { monthRange, weekRange, toMonthKey, toDayKey, recentMonthKeys };
