'use strict';

/** Error type that the central handler knows how to turn into a JSON response. */
class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    if (details) this.details = details;
    Error.captureStackTrace(this, ApiError);
  }
  static badRequest(msg = 'Bad request', details) { return new ApiError(400, msg, details); }
  static unauthorized(msg = 'Authentication required') { return new ApiError(401, msg); }
  static forbidden(msg = 'Not allowed') { return new ApiError(403, msg); }
  static notFound(msg = 'Resource not found') { return new ApiError(404, msg); }
  static conflict(msg = 'Conflict', details) { return new ApiError(409, msg, details); }
  static unprocessable(msg = 'Validation failed', details) { return new ApiError(422, msg, details); }
}

module.exports = ApiError;
