'use strict';
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const { isProd } = require('./config/env');
const routes = require('./routes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();
const FRONTEND_DIR = path.resolve(__dirname, '../../frontend');

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(morgan(isProd ? 'combined' : 'dev'));

app.use('/api', routes);

// The API and its client ship together: one origin, no CORS needed.
app.use(express.static(FRONTEND_DIR, { extensions: ['html'], maxAge: isProd ? '1h' : 0 }));
app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'index.html')));

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
