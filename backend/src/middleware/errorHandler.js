'use strict';
const { isProd } = require('../config/env');
const ApiError = require('../utils/ApiError');

function notFoundHandler(req, _res, next) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} does not exist`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  let status = err.status || 500;
  let message = err.message || 'Something went wrong';
  let details = err.details;

  if (err.name === 'ValidationError' && err.errors) {       // mongoose schema validation
    status = 422;
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    message = 'Please check the highlighted fields.';
  } else if (err.name === 'CastError') {                    // malformed ObjectId
    status = 400;
    message = `Invalid value for "${err.path}"`;
  } else if (err.code === 11000) {                          // unique index violation
    status = 409;
    message = `A record with that ${Object.keys(err.keyValue || { value: '' }).join(', ')} already exists`;
  }

  if (status >= 500) console.error('[error]', err);
  res.status(status).json({
    error: { message, ...(details ? { details } : {}), ...(isProd ? {} : { stack: err.stack }) },
  });
}

module.exports = { notFoundHandler, errorHandler };
