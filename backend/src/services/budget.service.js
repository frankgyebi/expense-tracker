'use strict';
const mongoose = require('mongoose');
const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const ApiError = require('../utils/ApiError');
const { monthRange, toMonthKey } = require('../utils/dates');

/**
 * Budgets for a month = budgets pinned to that month, plus recurring budgets
 * (month: null) for categories that have no month-specific override.
 */
async function listWithProgress(userId, monthKey) {
  const key = monthKey || toMonthKey(new Date());
  const { start, end } = monthRange(key);

  const [budgets, spentRows] = await Promise.all([
    Budget.find({ user: userId, $or: [{ month: key }, { month: null }] }).lean(),
    Transaction.aggregate([
      {
        $match: {
          user: new mongoose.Types.ObjectId(userId),
          type: 'expense',
          date: { $gte: start, $lt: end },
        },
      },
      { $group: { _id: '$category', spent: { $sum: '$amount' } } },
    ]),
  ]);

  const spentByCategory = new Map(spentRows.map((r) => [r._id, r.spent]));
  const chosen = new Map();
  budgets.forEach((b) => {
    const current = chosen.get(b.category);
    // A month-specific budget always wins over the recurring one.
    if (!current || (current.month === null && b.month !== null)) chosen.set(b.category, b);
  });

  return [...chosen.values()]
    .map((b) => {
      const spent = spentByCategory.get(b.category) || 0;
      return {
        id: b._id.toString(),
        category: b.category,
        month: b.month,
        recurring: b.month === null,
        limit: b.limit,
        spent,
        remaining: b.limit - spent,
        percent: b.limit ? Math.round((spent / b.limit) * 100) : 0,
        status: spent > b.limit ? 'over' : spent >= b.limit * 0.8 ? 'warning' : 'ok',
      };
    })
    .sort((a, b) => b.percent - a.percent);
}

async function upsert(userId, { category, limit, month }) {
  return Budget.findOneAndUpdate(
    { user: userId, category, month: month ?? null },
    { $set: { limit }, $setOnInsert: { user: userId, category, month: month ?? null } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
}

async function remove(userId, id) {
  const result = await Budget.deleteOne({ _id: id, user: userId });
  if (result.deletedCount === 0) throw ApiError.notFound('Budget not found');
}

module.exports = { listWithProgress, upsert, remove };
