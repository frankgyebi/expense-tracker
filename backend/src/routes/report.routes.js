'use strict';
const router = require('express').Router();
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { reportSchemas } = require('../validators');
const controller = require('../controllers/report.controller');

router.use(requireAuth);

router.get('/monthly', validate({ query: reportSchemas.monthly }), controller.monthly);
router.get('/weekly', validate({ query: reportSchemas.weekly }), controller.weekly);
router.get('/trend', validate({ query: reportSchemas.trend }), controller.trend);

module.exports = router;
