'use strict';
const router = require('express').Router();
const mongoose = require('mongoose');

router.get('/health', (_req, res) => {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  res.json({ status: 'ok', db: states[mongoose.connection.readyState] || 'unknown', uptime: process.uptime() });
});

router.use('/auth', require('./auth.routes'));
router.use('/transactions', require('./transaction.routes'));
router.use('/budgets', require('./budget.routes'));
router.use('/reports', require('./report.routes'));

module.exports = router;
