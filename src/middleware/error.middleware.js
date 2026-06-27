'use strict';

const logger = require('../utils/logger');
const { sendError } = require('../utils/response');

/**
 * Global Express error handler.
 * Must be the last middleware registered in app.js (4-arg signature).
 *
 * Handles:
 *  - Zod validation errors (passed via next(err) from validate middleware)
 *  - Generic AppErrors with a statusCode property
 *  - Unknown errors (500)
 */
// eslint-disable-next-line no-unused-vars
const errorMiddleware = (err, req, res, next) => {
  // Zod validation errors arrive pre-formatted by validate.middleware
  if (err.isValidationError) {
    return res.status(400).json(sendError('Validation failed', err.details));
  }

  // Known operational errors (thrown manually with a statusCode)
  if (err.statusCode) {
    logger.warn(`[${req.method}] ${req.originalUrl} — ${err.message}`);
    return res.status(err.statusCode).json(sendError(err.message));
  }

  // Unexpected errors
  logger.error('Unhandled server error', {
    method: req.method,
    url: req.originalUrl,
    error: err.message,
    stack: err.stack,
  });

  return res.status(500).json(sendError('Internal server error'));
};

module.exports = errorMiddleware;
