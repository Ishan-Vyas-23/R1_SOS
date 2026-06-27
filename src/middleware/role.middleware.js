'use strict';

const { sendError } = require('../utils/response');

/**
 * Role-based access control middleware factory.
 *
 * Usage in routes:
 *   router.get('/open', authenticate, authorize('STATION_STAFF', 'RPF', 'ADMIN'), handler);
 *
 * Must always be used AFTER authenticate, because it reads req.user.role.
 *
 * @param  {...string} allowedRoles  One or more role strings that may access the route.
 * @returns Express middleware
 */
const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    // Should never happen if authenticate runs first, but guard anyway
    return res.status(401).json(sendError('Not authenticated'));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json(
      sendError(`Access denied. Required role: ${allowedRoles.join(' or ')}`)
    );
  }

  return next();
};

module.exports = authorize;
