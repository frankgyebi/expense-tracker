'use strict';
const app = require('./app');
const { port } = require('./config/env');
const { connectDatabase, disconnectDatabase } = require('./config/db');

(async () => {
  try {
    await connectDatabase();
    const server = app.listen(port, '0.0.0.0', () => {
      console.log(`[expense-tracker] http://localhost:${port}`);
    });

    const shutdown = async (signal) => {
      console.log(`\n[expense-tracker] ${signal} received, shutting down`);
      server.close(async () => { await disconnectDatabase(); process.exit(0); });
      setTimeout(() => process.exit(1), 10000).unref();
    };
    ['SIGINT', 'SIGTERM'].forEach((s) => process.on(s, () => shutdown(s)));
  } catch (err) {
    console.error('[expense-tracker] failed to start:', err.message);
    process.exit(1);
  }
})();
