'use strict';
const asyncHandler = require('../utils/asyncHandler');
const service = require('../services/report.service');

exports.monthly = asyncHandler(async (req, res) => {
  res.json(await service.monthly(req.user.id, req.query.month));
});

exports.weekly = asyncHandler(async (req, res) => {
  res.json(await service.weekly(req.user.id, req.query.date));
});

exports.trend = asyncHandler(async (req, res) => {
  res.json({ trend: await service.trend(req.user.id, req.query.months) });
});
