'use strict';
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });

/**
 * Centralised, validated configuration.
 * The process refuses to boot with an unusable configuration rather than
 * failing later at the first request.
 */
function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`[config] Missing required environment variable: ${name}`);
  }
  return value;
}

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = required('JWT_SECRET');

if (jwtSecret.length < 32) {
  throw new Error('[config] JWT_SECRET must be at least 32 characters long.');
}
if (nodeEnv === 'production' && jwtSecret.includes('replace-me')) {
  throw new Error('[config] Refusing to start in production with the example JWT_SECRET.');
}

module.exports = {
  nodeEnv,
  isProd: nodeEnv === 'production',
  port: Number(process.env.PORT || 4001),
  mongoUri: required('MONGODB_URI', 'mongodb://127.0.0.1:27017/expense_tracker'),
  jwt: {
    secret: jwtSecret,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    cookieName: 'et_session',
    cookieSecure: process.env.COOKIE_SECURE === '1',
  },
};
