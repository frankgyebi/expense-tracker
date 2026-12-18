'use strict';
const jwt = require('jsonwebtoken');
const { jwt: jwtConfig } = require('../config/env');
const ApiError = require('../utils/ApiError');
const User = require('../models/User');

function signSession(res, user) {
  const token = jwt.sign({ sub: user.id }, jwtConfig.secret, { expiresIn: jwtConfig.expiresIn });
  res.cookie(jwtConfig.cookieName, token, {
    httpOnly: true,            // unreadable from JavaScript -> XSS cannot steal the session
    sameSite: 'lax',           // blocks cross-site form CSRF for state-changing requests
    secure: jwtConfig.cookieSecure,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
  return token;
}

function clearSession(res) {
  res.clearCookie(jwtConfig.cookieName, { path: '/' });
}

/** Rejects the request unless a valid session cookie maps to an existing user. */
async function requireAuth(req, _res, next) {
  try {
    const token = req.cookies?.[jwtConfig.cookieName];
    if (!token) throw ApiError.unauthorized();
    const payload = jwt.verify(token, jwtConfig.secret);
    const user = await User.findById(payload.sub);
    if (!user) throw ApiError.unauthorized('Session no longer valid');
    req.user = user;
    return next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return next(ApiError.unauthorized('Session expired, please sign in again'));
    }
    return next(err);
  }
}

module.exports = { signSession, clearSession, requireAuth };
