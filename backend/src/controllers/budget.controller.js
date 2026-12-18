'use strict';
const asyncHandler = require('../utils/asyncHandler');
const service = require('../services/budget.service');

exports.list = asyncHandler(async (req, res) => {
  res.json({ budgets: await service.listWithProgress(req.user.id, req.query.month) });
});

exports.upsert = asyncHandler(async (req, res) => {
  const budget = await service.upsert(req.user.id, req.body);
  res.status(201).json({ budget: budget.toJSON() });
});

exports.remove = asyncHandler(async (req, res) => {
  await service.remove(req.user.id, req.params.id);
  res.status(204).send();
});
