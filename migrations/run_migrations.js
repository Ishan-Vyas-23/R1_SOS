'use strict';

/**
 * Migration runner — executes SQL files in order against the configured DB.
 *
 * Usage:
 *   node migrations/run_migrations.js
 *
 * Tracks which migrations have already run in a `schema_migrations` table
 * so it is safe to run multiple times (idempotent).
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const client = new Client({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

const MIGRATIONS_DIR = __dirname;

async function ensureMigrationsTable() {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename   VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

async function getAppliedMigrations() {
  const { rows } = await client.query(
    'SELECT filename FROM schema_migrations ORDER BY filename'
  );
  return new Set(rows.map((r) => r.filename));
}

async function runMigrations() {
  await client.connect();
  console.log('Connected to PostgreSQL');

  await ensureMigrationsTable();

  const applied = await getAppliedMigrations();

  // Collect all .sql files in this directory, sorted by filename
  const sqlFiles = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  if (sqlFiles.length === 0) {
    console.log('No migration files found.');
    await client.end();
    return;
  }

  let ranCount = 0;

  for (const file of sqlFiles) {
    if (applied.has(file)) {
      console.log(`  ✓ Already applied: ${file}`);
      continue;
    }

    const filePath = path.join(MIGRATIONS_DIR, file);
    const sql = fs.readFileSync(filePath, 'utf8');

    console.log(`  → Running: ${file}`);
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query(
        'INSERT INTO schema_migrations (filename) VALUES ($1)',
        [file]
      );
      await client.query('COMMIT');
      console.log(`  ✓ Applied:  ${file}`);
      ranCount++;
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`  ✗ Failed:   ${file}`);
      console.error(`    ${err.message}`);
      await client.end();
      process.exit(1);
    }
  }

  if (ranCount === 0) {
    console.log('\nDatabase is already up to date.');
  } else {
    console.log(`\n${ranCount} migration(s) applied successfully.`);
  }

  await client.end();
}

runMigrations().catch((err) => {
  console.error('Migration runner crashed:', err.message);
  process.exit(1);
});
