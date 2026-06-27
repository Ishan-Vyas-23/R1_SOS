'use strict';

const service = require('../services/sos.service');
const { sendSuccess, sendError } = require('../utils/response');

/**
 * Controllers are intentionally thin.
 * Each function: extract inputs → call service → send response.
 * All business logic and error throwing lives in sos.service.js.
 */

// ── Passenger endpoints ───────────────────────────────────────────────────────

/**
 * POST /api/sos
 * Passenger triggers an SOS request.
 */
const createSos = async (req, res, next) => {
  try {
    const request = await service.createSosRequest(req.user, req.body);
    return res.status(201).json(sendSuccess(request, 'SOS request created successfully'));
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/sos/my-requests
 * Passenger views their own SOS history.
 */
const getMyRequests = async (req, res, next) => {
  try {
    const requests = await service.getMyRequests(req.user.id);
    return res.status(200).json(sendSuccess(requests));
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/sos/:id
 * Get a single SOS request by ID.
 * Passengers can only fetch their own; authority roles can fetch any.
 */
const getRequestById = async (req, res, next) => {
  try {
    const request = await service.getRequestById(req.params.id, req.user);
    return res.status(200).json(sendSuccess(request));
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/sos/:id/cancel
 * Passenger cancels their own OPEN request.
 */
const cancelRequest = async (req, res, next) => {
  try {
    const updated = await service.cancelRequest(req.params.id, req.user, req.body.note);
    return res.status(200).json(sendSuccess(updated, 'SOS request cancelled'));
  } catch (err) {
    return next(err);
  }
};

// ── Authority endpoints ───────────────────────────────────────────────────────

/**
 * GET /api/sos/open
 * Authority views all OPEN requests (dashboard queue).
 */
const getOpenRequests = async (req, res, next) => {
  try {
    const requests = await service.getOpenRequests();
    return res.status(200).json(sendSuccess(requests));
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/sos/all
 * Authority views all SOS requests across all statuses.
 */
const getAllRequests = async (req, res, next) => {
  try {
    const requests = await service.getAllRequests();
    return res.status(200).json(sendSuccess(requests));
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/sos/:id/acknowledge
 * Authority acknowledges an OPEN request — moves it to ACKNOWLEDGED
 * and assigns themselves to the ticket.
 */
const acknowledgeRequest = async (req, res, next) => {
  try {
    const updated = await service.acknowledgeRequest(req.params.id, req.user, req.body.note);
    return res.status(200).json(sendSuccess(updated, 'SOS request acknowledged'));
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/sos/:id/status
 * Authority moves a request to any valid next status (used for IN_PROGRESS).
 */
const updateStatus = async (req, res, next) => {
  try {
    const updated = await service.updateRequestStatus(
      req.params.id,
      req.user,
      req.body.status,
      req.body.note
    );
    return res.status(200).json(sendSuccess(updated, `Status updated to ${req.body.status}`));
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/sos/:id/resolve
 * Authority marks an IN_PROGRESS request as RESOLVED.
 */
const resolveRequest = async (req, res, next) => {
  try {
    const updated = await service.resolveRequest(req.params.id, req.user, req.body.note);
    return res.status(200).json(sendSuccess(updated, 'SOS request resolved'));
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  createSos,
  getMyRequests,
  getRequestById,
  cancelRequest,
  getOpenRequests,
  getAllRequests,
  acknowledgeRequest,
  updateStatus,
  resolveRequest,
};
