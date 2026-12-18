'use strict';
const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const { monthRange, weekRange, toMonthKey, toDayKey, recentMonthKeys } = require('../utils/dates');

const oid = (id) => new mongoose.Types.ObjectId(id);

async function totalsBetween(userId, start, end) {
  const rows = await Transaction.aggregate([
    { $match: { user: oid(userId), date: { $gte: start, $lt: end } } },
    { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);
  const out = { income: 0, expense: 0, count: 0 };
  rows.forEach((r) => { out[r._id] = r.total; out.count += r.count; });
  out.balance = out.income - out.expense;
  return out;
}

async function byCategory(userId, start, end, type = 'expense') {
  const rows = await Transaction.aggregate([
    { $match: { user: oid(userId), type, date: { $gte: start, $lt: end } } },
    { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    { $sort: { total: -1 } },
  ]);
  return rows.map((r) => ({ category: r._id, total: r.total, count: r.count }));
}

/** Dense per-day series (days with no activity are returned as zeroes). */
async function byDay(userId, start, end) {
  const rows = await Transaction.aggregate([
    { $match: { user: oid(userId), date: { $gte: start, $lt: end } } },
    {
      $group: {
        _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$date' } }, type: '$type' },
        total: { $sum: '$amount' },
      },
    },
  ]);
  const map = new Map();
  rows.forEach((r) => {
    const entry = map.get(r._id.day) || { day: r._id.day, income: 0, expense: 0 };
    entry[r._id.type] = r.total;
    map.set(r._id.day, entry);
  });
  const series = [];
  for (let d = new Date(start); d < end; d.setDate(d.getDate() + 1)) {
    const key = toDayKey(d);
    series.push(map.get(key) || { day: key, income: 0, expense: 0 });
  }
  return series;
}

async function monthly(userId, monthKey) {
  const key = monthKey || toMonthKey(new Date());
  const { start, end } = monthRange(key);
  const [totals, expenseByCategory, incomeByCategory, days] = await Promise.all([
    totalsBetween(userId, start, end),
    byCategory(userId, start, end, 'expense'),
    byCategory(userId, start, end, 'income'),
    byDay(userId, start, end),
  ]);
  return { month: key, range: { start, end }, totals, expenseByCategory, incomeByCategory, days };
}

async function weekly(userId, date) {
  const { start, end } = weekRange(date || new Date());
  const [totals, expenseByCategory, days] = await Promise.all([
    totalsBetween(userId, start, end),
    byCategory(userId, start, end, 'expense'),
    byDay(userId, start, end),
  ]);
  return { range: { start, end }, totals, expenseByCategory, days };
}

/** Income/expense totals for the last N months — the trend chart. */
async function trend(userId, months) {
  const keys = recentMonthKeys(months);
  const { start } = monthRange(keys[0]);
  const { end } = monthRange(keys[keys.length - 1]);
  const rows = await Transaction.aggregate([
    { $match: { user: oid(userId), date: { $gte: start, $lt: end } } },
    {
      $group: {
        _id: { month: { $dateToString: { format: '%Y-%m', date: '$date' } }, type: '$type' },
        total: { $sum: '$amount' },
      },
    },
  ]);
  const map = new Map(keys.map((k) => [k, { month: k, income: 0, expense: 0 }]));
  rows.forEach((r) => { const e = map.get(r._id.month); if (e) e[r._id.type] = r.total; });
  return [...map.values()];
}

module.exports = { monthly, weekly, trend, totalsBetween };
