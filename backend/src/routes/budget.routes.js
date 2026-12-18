'use strict';
const router = require('express').Router();
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { budgetSchemas } = require('../validators');
const controller = require('../controllers/budget.controller');

router.use(requireAuth);

router.get('/', validate({ query: budgetSchemas.list }), controller.list);
router.put('/', validate({ body: budgetSchemas.upsert }), controller.upsert);
router.delete('/:id', validate({ params: budgetSchemas.idParam }), controller.remove);

module.exports = router;
