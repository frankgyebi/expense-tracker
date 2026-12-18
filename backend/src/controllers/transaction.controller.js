'use strict';
const asyncHandler = require('../utils/asyncHandler');
const service = require('../services/transaction.service');

exports.list = asyncHandler(async (req, res) => {
  res.json(await service.list(req.user.id, req.query));
});

exports.create = asyncHandler(async (req, res) => {
  const tx = await service.create(req.user.id, req.body);
  res.status(201).json({ transaction: tx.toJSON() });
});

exports.update = asyncHandler(async (req, res) => {
  const tx = await service.update(req.user.id, req.params.id, req.body);
  res.json({ transaction: tx.toJSON() });
});

exports.remove = asyncHandler(async (req, res) => {
  await service.remove(req.user.id, req.params.id);
  res.status(204).send();
});

exports.categories = asyncHandler(async (req, res) => {
  res.json({ categories: await service.categories(req.user.id) });
});
