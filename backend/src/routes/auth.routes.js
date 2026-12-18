'use strict';
const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { authSchemas } = require('../validators');
const controller = require('../controllers/auth.controller');

// Brute-force protection on the credential endpoints only.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { message: 'Too many attempts. Try again in a few minutes.' } },
});

router.post('/register', authLimiter, validate({ body: authSchemas.register }), controller.register);
router.post('/login', authLimiter, validate({ body: authSchemas.login }), controller.login);
router.post('/logout', controller.logout);
router.get('/me', requireAuth, controller.me);

module.exports = router;
