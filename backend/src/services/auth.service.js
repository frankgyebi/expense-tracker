'use strict';
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

async function register({ name, email, password, currency }) {
  const existing = await User.findOne({ email });
  if (existing) throw ApiError.conflict('That email address is already registered');
  const passwordHash = await User.hashPassword(password);
  return User.create({ name, email, passwordHash, currency: currency || 'GHS' });
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  // Same message for both failure modes so the endpoint cannot be used to enumerate accounts.
  if (!user || !(await user.verifyPassword(password))) {
    throw ApiError.unauthorized('Email or password is incorrect');
  }
  return user;
}

module.exports = { register, login };
