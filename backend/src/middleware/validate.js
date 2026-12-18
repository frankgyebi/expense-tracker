'use strict';
const ApiError = require('../utils/ApiError');

/**
 * validate({ body, query, params }) — Zod schemas.
 * Parsed (coerced, defaulted, stripped) data replaces the raw input.
 */
module.exports = (schemas) => (req, _res, next) => {
  for (const key of ['params', 'query', 'body']) {
    const schema = schemas[key];
    if (!schema) continue;
    const result = schema.safeParse(req[key]);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        field: [key, ...i.path].join('.').replace(/^body\./, ''),
        message: i.message,
      }));
      return next(ApiError.unprocessable('Please check the highlighted fields.', details));
    }
    // req.query is a getter in Express 5-style setups; defineProperty keeps it assignable.
    Object.defineProperty(req, key, { value: result.data, writable: true, configurable: true });
  }
  return next();
};
