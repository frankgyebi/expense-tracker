'use strict';
const router = require('express').Router();
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { transactionSchemas } = require('../validators');
const controller = require('../controllers/transaction.controller');

router.use(requireAuth);

router.get('/', validate({ query: transactionSchemas.list }), controller.list);
router.get('/categories', controller.categories);
router.post('/', validate({ body: transactionSchemas.create }), controller.create);
router.patch('/:id', validate({ params: transactionSchemas.idParam, body: transactionSchemas.update }), controller.update);
router.delete('/:id', validate({ params: transactionSchemas.idParam }), controller.remove);

module.exports = router;
