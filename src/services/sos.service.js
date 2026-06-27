'use strict';

const model = require('../models/sos.model');
const { SOS_STATUS, VALID_TRANSITIONS, TERMINAL_STATUSES } = require('../utils/constants');
const logger = require('../utils/logger');

/**
 * All business logic lives here.
 * Controllers call service functions; services call model functions.
 *
 * Errors are thrown as plain Error objects with a statusCode property
 * so the global error handler can return the right HTTP status.
 */

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Create an operational error that the error middleware will handle cleanly.
 */
const appError = (message, statusCode = 400) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

/**
 * Fetch a request by ID or throw 404.
 */
const getOrThrow = async (id) => {
  const request = await model.findById(id);
  if (!request) throw appError('SOS request not found', 404);
  return request;
};

/**
 * Assert that a status transition is allowed by the state machine.
 */
const assertTransition = (currentStatus, targetStatus) => {
  if (TERMINAL_STATUSES.includes(currentStatus)) {
    throw appError(
      `Cannot change status — request is already ${currentStatus}`,
      409
    );
  }

  const allowed = VALID_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(targetStatus)) {
    throw appError(
      `Invalid transition: ${currentStatus} → ${targetStatus}. ` +
      `Allowed: ${allowed.length ? allowed.join(', ') : 'none'}`,
      409
    );
  }
};

// ── Passenger operations ──────────────────────────────────────────────────────

/**
 * Create a new SOS request.
 * Passenger identity is taken from the JWT claims (req.user), not the body.
 */
const createSosRequest = async (user, body) => {
  const request = await model.createRequest({
    passenger_id: user.id,
    passenger_name: user.name,
    passenger_phone: user.phone,
    station_code: body.station_code,
    platform_number: body.platform_number,
    emergency_type: body.emergency_type,
    description: body.description,
  });

  await model.insertAudit({
    request_id: request.id,
    action: 'CREATED',
    performed_by: user.id,
    old_status: null,
    new_status: SOS_STATUS.OPEN,
    note: 'SOS request created by passenger',
  });

  logger.info(`SOS created: ${request.id} [${request.emergency_type}] by passenger ${user.id}`);
  return request;
};

/**
 * Return all SOS requests for the authenticated passenger.
 */
const getMyRequests = async (userId) => {
  return model.findByPassengerId(userId);
};

/**
 * Return a single SOS request.
 * Passengers may only fetch their own; authority roles can fetch any.
 */
const getRequestById = async (id, user) => {
  const request = await getOrThrow(id);

  const isAuthority = ['STATION_STAFF', 'RPF', 'ADMIN'].includes(user.role);
  if (!isAuthority && request.passenger_id !== user.id) {
    throw appError('You do not have access to this SOS request', 403);
  }

  return request;
};

/**
 * Passenger cancels their own OPEN request.
 */
const cancelRequest = async (id, user, note) => {
  const request = await getOrThrow(id);

  // Passengers can only cancel their own requests
  if (request.passenger_id !== user.id) {
    throw appError('You can only cancel your own SOS requests', 403);
  }

  assertTransition(request.status, SOS_STATUS.CANCELLED);

  const updated = await model.updateStatus(id, SOS_STATUS.CANCELLED);

  await model.insertAudit({
    request_id: id,
    action: 'CANCELLED',
    performed_by: user.id,
    old_status: request.status,
    new_status: SOS_STATUS.CANCELLED,
    note: note || 'Cancelled by passenger',
  });

  logger.info(`SOS cancelled: ${id} by passenger ${user.id}`);
  return updated;
};

// ── Authority operations ──────────────────────────────────────────────────────

/**
 * Return all OPEN requests (authority dashboard queue).
 */
const getOpenRequests = async () => {
  return model.findOpenRequests();
};

/**
 * Return every SOS request regardless of status.
 */
const getAllRequests = async () => {
  return model.findAllRequests();
};

/**
 * Authority acknowledges an OPEN request.
 * Assigns the staff member to the ticket.
 */
const acknowledgeRequest = async (id, user, note) => {
  const request = await getOrThrow(id);

  assertTransition(request.status, SOS_STATUS.ACKNOWLEDGED);

  const updated = await model.updateStatus(id, SOS_STATUS.ACKNOWLEDGED, {
    assigned_staff_id: user.id,
    assigned_staff_name: user.name,
  });

  await model.insertAudit({
    request_id: id,
    action: 'ACKNOWLEDGED',
    performed_by: user.id,
    old_status: request.status,
    new_status: SOS_STATUS.ACKNOWLEDGED,
    note: note || `Acknowledged by ${user.name || user.id}`,
  });

  logger.info(`SOS acknowledged: ${id} by staff ${user.id}`);
  return updated;
};

/**
 * Authority updates status to any valid next state via the free-form
 * PATCH /:id/status endpoint (used for IN_PROGRESS, etc.).
 */
const updateRequestStatus = async (id, user, targetStatus, note) => {
  const request = await getOrThrow(id);

  assertTransition(request.status, targetStatus);

  const updated = await model.updateStatus(id, targetStatus);

  await model.insertAudit({
    request_id: id,
    action: `STATUS_CHANGED_TO_${targetStatus}`,
    performed_by: user.id,
    old_status: request.status,
    new_status: targetStatus,
    note: note || null,
  });

  logger.info(`SOS ${id}: ${request.status} → ${targetStatus} by ${user.id}`);
  return updated;
};

/**
 * Authority resolves a request that is IN_PROGRESS.
 */
const resolveRequest = async (id, user, note) => {
  const request = await getOrThrow(id);

  assertTransition(request.status, SOS_STATUS.RESOLVED);

  const updated = await model.updateStatus(id, SOS_STATUS.RESOLVED);

  await model.insertAudit({
    request_id: id,
    action: 'RESOLVED',
    performed_by: user.id,
    old_status: request.status,
    new_status: SOS_STATUS.RESOLVED,
    note: note || `Resolved by ${user.name || user.id}`,
  });

  logger.info(`SOS resolved: ${id} by staff ${user.id}`);
  return updated;
};

module.exports = {
  createSosRequest,
  getMyRequests,
  getRequestById,
  cancelRequest,
  getOpenRequests,
  getAllRequests,
  acknowledgeRequest,
  updateRequestStatus,
  resolveRequest,
};
