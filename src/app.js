'use strict';

const express = require('express');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');

const env = require('./config/env');
const logger = require('./utils/logger');
const { checkDbConnection } = require('./config/db');
const { sendSuccess, sendError } = require('./utils/response');
const errorMiddleware = require('./middleware/error.middleware');
const sosRoutes = require('./routes/sos.routes');

const app = express();

// ── Body parsing ──────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Request logger (dev only) ─────────────────────────────────────────────────
if (env.nodeEnv === 'development') {
  app.use((req, _res, next) => {
    logger.http(`${req.method} ${req.originalUrl}`);
    next();
  });
}

// ── Swagger / API docs ────────────────────────────────────────────────────────
const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'R1 Super App — SOS Service',
      version: '1.0.0',
      description: 'Emergency coordination API for Ahmedabad Junction passengers',
    },
    servers: [{ url: `http://localhost:${env.port}` }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
    },
    security: [{ bearerAuth: [] }],
  },
  apis: ['./src/routes/*.js'],
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/health', async (_req, res) => {
  const dbOk = await checkDbConnection();
  const status = dbOk ? 'ok' : 'degraded';
  const httpStatus = dbOk ? 200 : 503;
  return res.status(httpStatus).json(
    sendSuccess({ service: env.serviceName, status, db: dbOk ? 'connected' : 'unreachable' })
  );
});

// ── API routes ────────────────────────────────────────────────────────────────
app.use('/api/sos', sosRoutes);

// ── 404 catch-all ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  return res.status(404).json(sendError('Route not found'));
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use(errorMiddleware);

module.exports = app;
