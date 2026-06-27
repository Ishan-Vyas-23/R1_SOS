'use strict';

const { v4: uuidv4 } = require('uuid');
const { pool } = require('../config/db');

/**
 * Data access layer — all raw SQL lives here.
 * Services call these functions; nothing above this layer touches the DB directly.
 */

// ── SOS Requests ──────────────────────────────────────────────────────────────

/**
 * Insert a new SOS request row and return it.
 */
const createRequest = async ({
  passenger_id,
  passenger_name,
  passenger_phone,
  station_code,
  platform_number,
  emergency_type,
  description,
}) => {
  const id = uuidv4();
  const { rows } = await pool.query(
    `INSERT INTO sos_requests (
       id, passenger_id, passenger_name, passenger_phone,
       station_code, platform_number, emergency_type,
       description, status, created_at, updated_at
     ) VALUES (
       $1, $2, $3, $4,
       $5, $6, $7,
       $8, 'OPEN', NOW(), NOW()
     )
     RETURNING *`,
    [
      id,
      passenger_id,
      passenger_name || null,
      passenger_phone || null,
      station_code || null,
      platform_number || null,
      emergency_type,
      description || null,
    ]
  );
  return rows[0];
};

/**
 * Find a single SOS request by its UUID.
 */
const findById = async (id) => {
  const { rows } = await pool.query(
    'SELECT * FROM sos_requests WHERE id = $1',
    [id]
  );
  return rows[0] || null;
};

/**
 * All requests belonging to a specific passenger (newest first).
 */
const findByPassengerId = async (passengerId) => {
  const { rows } = await pool.query(
    'SELECT * FROM sos_requests WHERE passenger_id = $1 ORDER BY created_at DESC',
    [passengerId]
  );
  return rows;
};

/**
 * All requests with status = OPEN (authority dashboard queue).
 */
const findOpenRequests = async () => {
  const { rows } = await pool.query(
    `SELECT * FROM sos_requests WHERE status = 'OPEN' ORDER BY created_at ASC`
  );
  return rows;
};

/**
 * All requests regardless of status (authority full view), newest first.
 */
const findAllRequests = async () => {
  const { rows } = await pool.query(
    'SELECT * FROM sos_requests ORDER BY created_at DESC'
  );
  return rows;
};

/**
 * Generic status update — also stamps updated_at and any terminal timestamps.
 *
 * @param {string} id         SOS request UUID
 * @param {string} newStatus  Target status string
 * @param {object} extra      Optional fields: assigned_staff_id, assigned_staff_name
 */
const updateStatus = async (id, newStatus, extra = {}) => {
  // Build dynamic timestamp columns for terminal states
  let extraSql = '';
  const values = [newStatus, id];

  if (newStatus === 'RESOLVED') {
    extraSql = ', resolved_at = NOW()';
  } else if (newStatus === 'CANCELLED') {
    extraSql = ', cancelled_at = NOW()';
  }

  // Optionally assign staff when acknowledging / in_progress
  if (extra.assigned_staff_id) {
    extraSql += ', assigned_staff_id = $3, assigned_staff_name = $4';
    values.push(extra.assigned_staff_id, extra.assigned_staff_name || null);
  }

  const { rows } = await pool.query(
    `UPDATE sos_requests
        SET status = $1, updated_at = NOW() ${extraSql}
      WHERE id = $2
      RETURNING *`,
    values
  );
  return rows[0] || null;
};

// ── Audit Log ─────────────────────────────────────────────────────────────────

/**
 * Append a row to sos_request_audit.
 * Called after every status transition so there is a full history trail.
 */
const insertAudit = async ({
  request_id,
  action,
  performed_by,
  old_status,
  new_status,
  note,
}) => {
  const id = uuidv4();
  const { rows } = await pool.query(
    `INSERT INTO sos_request_audit (
       id, request_id, action, performed_by,
       old_status, new_status, note, created_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
     RETURNING *`,
    [id, request_id, action, performed_by, old_status || null, new_status || null, note || null]
  );
  return rows[0];
};

/**
 * Full audit trail for a given SOS request (oldest first).
 */
const findAuditByRequestId = async (requestId) => {
  const { rows } = await pool.query(
    'SELECT * FROM sos_request_audit WHERE request_id = $1 ORDER BY created_at ASC',
    [requestId]
  );
  return rows;
};

module.exports = {
  createRequest,
  findById,
  findByPassengerId,
  findOpenRequests,
  findAllRequests,
  updateStatus,
  insertAudit,
  findAuditByRequestId,
};
