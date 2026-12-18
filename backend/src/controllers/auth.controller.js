'use strict';
const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/auth.service');
const { signSession, clearSession } = require('../middleware/auth');

exports.register = asyncHandler(async (req, res) => {
  const user = await authService.register(req.body);
  signSession(res, user);
  res.status(201).json({ user: user.toJSON() });
});

exports.login = asyncHandler(async (req, res) => {
  const user = await authService.login(req.body);
  signSession(res, user);
  res.json({ user: user.toJSON() });
});

exports.logout = asyncHandler(async (_req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

exports.me = asyncHandler(async (req, res) => {
  res.json({ user: req.user.toJSON() });
});
