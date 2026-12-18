'use strict';
const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const ApiError = require('../utils/ApiError');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Turns validated query params into a Mongo filter scoped to one user.
 * The id is cast explicitly because the aggregation pipeline — unlike find() —
 * does not apply schema casting to a string id.
 */
function buildFilter(userId, q) {
  const filter = { user: new mongoose.Types.ObjectId(userId) };
  if (q.type) filter.type = q.type;
  if (q.category) filter.category = q.category;
  if (q.from || q.to) {
    filter.date = {};
    if (q.from) filter.date.$gte = q.from;
    if (q.to) filter.date.$lte = q.to;
  }
  if (q.min != null || q.max != null) {
    filter.amount = {};
    if (q.min != null) filter.amount.$gte = Math.round(q.min * 100);
    if (q.max != null) filter.amount.$lte = Math.round(q.max * 100);
  }
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), 'i');
    filter.$or = [{ note: rx }, { category: rx }];
  }
  return filter;
}

async function list(userId, query) {
  const filter = buildFilter(userId, query);
  const sortMap = { date: { date: 1 }, '-date': { date: -1 }, amount: { amount: 1 }, '-amount': { amount: -1 } };
  const skip = (query.page - 1) * query.limit;

  const [items, total, totalsAgg] = await Promise.all([
    Transaction.find(filter).sort(sortMap[query.sort]).skip(skip).limit(query.limit).lean({ virtuals: false }),
    Transaction.countDocuments(filter),
    Transaction.aggregate([
      { $match: filter },
      { $group: { _id: '$type', total: { $sum: '$amount' } } },
    ]),
  ]);

  const totals = { income: 0, expense: 0 };
  totalsAgg.forEach((row) => { totals[row._id] = row.total; });

  return {
    items: items.map((t) => ({ ...t, id: t._id.toString(), user: t.user.toString(), _id: undefined })),
    page: query.page,
    limit: query.limit,
    total,
    pages: Math.max(1, Math.ceil(total / query.limit)),
    totals: { ...totals, balance: totals.income - totals.expense },
  };
}

async function getOwned(userId, id) {
  const tx = await Transaction.findOne({ _id: id, user: userId });
  if (!tx) throw ApiError.notFound('Transaction not found');
  return tx;
}

const create = (userId, data) => Transaction.create({ ...data, user: userId });

async function update(userId, id, data) {
  const tx = await getOwned(userId, id);
  Object.assign(tx, data);
  await tx.save();
  return tx;
}

async function remove(userId, id) {
  const result = await Transaction.deleteOne({ _id: id, user: userId });
  if (result.deletedCount === 0) throw ApiError.notFound('Transaction not found');
}

/** Categories the user has actually used, most used first — powers the filter UI. */
async function categories(userId) {
  const rows = await Transaction.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(userId) } },
    { $group: { _id: { category: '$category', type: '$type' }, count: { $sum: 1 } } },
    { $sort: { count: -1 } },
  ]);
  return rows.map((r) => ({ category: r._id.category, type: r._id.type, count: r.count }));
}

module.exports = { list, create, update, remove, getOwned, categories, buildFilter };
