'use strict';
const mongoose = require('mongoose');
const { mongoUri } = require('./env');

mongoose.set('strictQuery', true);

async function connectDatabase() {
  mongoose.connection.on('error', (err) => console.error('[mongo] connection error:', err.message));
  mongoose.connection.on('disconnected', () => console.warn('[mongo] disconnected'));

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 8000,
    autoIndex: true, // small dataset; indexes are declared on the models
  });

  const { name, host, port } = mongoose.connection;
  console.log(`[mongo] connected to ${host}:${port}/${name}`);
  return mongoose.connection;
}

async function disconnectDatabase() {
  await mongoose.connection.close();
}

module.exports = { connectDatabase, disconnectDatabase };
