'use strict';

const { Pool } = require('pg');
const env = require('./env');
const logger = require('../utils/logger');

/**
 * Shared PostgreSQL connection pool.
 * All models import this pool and call pool.query() directly.
 */
const pool = new Pool({
  host: env.db.host,
  port: env.db.port,
  database: env.db.database,
  user: env.db.user,
  password: env.db.password,
  // Keep pool small for an MVP single-service deployment
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('connect', () => {
  logger.debug('PostgreSQL pool: new client connected');
});

pool.on('error', (err) => {
  logger.error('PostgreSQL pool: unexpected error on idle client', { error: err.message });
});

/**
 * Lightweight health check — used by /health endpoint.
 * Returns true if the DB responds, false otherwise.
 */
async function checkDbConnection() {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

module.exports = { pool, checkDbConnection };
