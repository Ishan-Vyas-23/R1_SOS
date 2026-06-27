'use strict';

const { Router } = require('express');
const controller = require('../controllers/sos.controller');
const authenticate = require('../middleware/auth.middleware');
const authorize = require('../middleware/role.middleware');
const validate = require('../middleware/validate.middleware');
const schemas = require('../validators/sos.schemas');
const { ROLES, AUTHORITY_ROLES } = require('../utils/constants');

const router = Router();

// Shorthand for authority-only guard
const authorityOnly = authorize(...AUTHORITY_ROLES);

// ─────────────────────────────────────────────────────────────────────────────
// NOTE ON ROUTE ORDER
// Express matches routes top-to-bottom.
// Static paths like /open and /all MUST be registered BEFORE /:id so they
// are not swallowed by the dynamic segment.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @openapi
 * /api/sos/open:
 *   get:
 *     summary: Get all OPEN SOS requests (authority dashboard queue)
 *     tags: [Authority]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of open SOS requests
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */
router.get('/open', authenticate, authorityOnly, controller.getOpenRequests);

/**
 * @openapi
 * /api/sos/all:
 *   get:
 *     summary: Get all SOS requests across all statuses (authority only)
 *     tags: [Authority]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of all SOS requests
 */
router.get('/all', authenticate, authorityOnly, controller.getAllRequests);

/**
 * @openapi
 * /api/sos/my-requests:
 *   get:
 *     summary: Get all SOS requests for the authenticated passenger
 *     tags: [Passenger]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Passenger's SOS history
 */
router.get('/my-requests', authenticate, authorize(ROLES.TOURIST), controller.getMyRequests);

/**
 * @openapi
 * /api/sos:
 *   post:
 *     summary: Create a new SOS request
 *     tags: [Passenger]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - emergency_type
 *             properties:
 *               emergency_type:
 *                 type: string
 *                 enum: [MEDICAL, SECURITY, WOMAN_SAFETY, LOST_CHILD, FIRE, OTHER]
 *               station_code:
 *                 type: string
 *               platform_number:
 *                 type: string
 *               description:
 *                 type: string
 *     responses:
 *       201:
 *         description: SOS request created
 *       400:
 *         description: Validation error
 */
router.post(
  '/',
  authenticate,
  authorize(ROLES.TOURIST),
  validate(schemas.createSos),
  controller.createSos
);

/**
 * @openapi
 * /api/sos/{id}:
 *   get:
 *     summary: Get a single SOS request by ID
 *     tags: [Passenger, Authority]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: SOS request detail
 *       403:
 *         description: Forbidden (passenger accessing another passenger's request)
 *       404:
 *         description: Not found
 */
router.get('/:id', authenticate, controller.getRequestById);

/**
 * @openapi
 * /api/sos/{id}/cancel:
 *   patch:
 *     summary: Passenger cancels their own OPEN SOS request
 *     tags: [Passenger]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               note:
 *                 type: string
 *     responses:
 *       200:
 *         description: Request cancelled
 *       409:
 *         description: Invalid status transition
 */
router.patch(
  '/:id/cancel',
  authenticate,
  authorize(ROLES.TOURIST),
  validate(schemas.cancelBody),
  controller.cancelRequest
);

/**
 * @openapi
 * /api/sos/{id}/acknowledge:
 *   patch:
 *     summary: Authority acknowledges an OPEN SOS request
 *     tags: [Authority]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               note:
 *                 type: string
 *     responses:
 *       200:
 *         description: Request acknowledged and staff assigned
 *       409:
 *         description: Invalid transition
 */
router.patch(
  '/:id/acknowledge',
  authenticate,
  authorityOnly,
  validate(schemas.acknowledgeBody),
  controller.acknowledgeRequest
);

/**
 * @openapi
 * /api/sos/{id}/status:
 *   patch:
 *     summary: Authority updates status (e.g. ACKNOWLEDGED → IN_PROGRESS)
 *     tags: [Authority]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [OPEN, ACKNOWLEDGED, IN_PROGRESS, RESOLVED, CANCELLED]
 *               note:
 *                 type: string
 *     responses:
 *       200:
 *         description: Status updated
 *       409:
 *         description: Invalid transition
 */
router.patch(
  '/:id/status',
  authenticate,
  authorityOnly,
  validate(schemas.updateStatus),
  controller.updateStatus
);

/**
 * @openapi
 * /api/sos/{id}/resolve:
 *   patch:
 *     summary: Authority resolves an IN_PROGRESS SOS request
 *     tags: [Authority]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               note:
 *                 type: string
 *     responses:
 *       200:
 *         description: Request resolved
 *       409:
 *         description: Invalid transition
 */
router.patch(
  '/:id/resolve',
  authenticate,
  authorityOnly,
  validate(schemas.resolveBody),
  controller.resolveRequest
);

module.exports = router;
