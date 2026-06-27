"use strict";

const jwt = require("jsonwebtoken");
const env = require("../config/env");
const logger = require("../utils/logger");
const { sendError } = require("../utils/response");

/**
 * JWT authentication middleware.
 *
 * Verifies the Bearer token from the Authorization header using the
 * shared JWT secret. On success, attaches the decoded claims to req.user
 * so downstream middleware and controllers can read identity without
 * touching the token again.
 *
 * Expected token claims (set by auth-service):
 *   sub / id   — passenger or staff UUID
 *   phone      — user phone number
 *   name       — user display name
 *   role       — one of TOURIST | STATION_STAFF | RPF | ADMIN
 *   iss        — must match JWT_ISSUER in env
 */
const authenticate = (req, res, next) => {
  const authHeader = req.headers["authorization"];

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res
      .status(401)
      .json(sendError("Authorization header missing or malformed"));
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, env.jwt.secret);

    // Normalise: auth-service may use either `sub` or `id` as the user UUID
    req.user = {
      id: decoded.sub || decoded.id,
      phone: decoded.phone || null,
      name: decoded.name || null,
      role: decoded.role,
    };

    logger.debug(`Authenticated user ${req.user.id} [${req.user.role}]`);
    return next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json(sendError("Token has expired"));
    }
    if (err.name === "JsonWebTokenError") {
      return res.status(401).json(sendError("Invalid token"));
    }
    logger.error("JWT verification error", { error: err.message });
    return res.status(401).json(sendError("Authentication failed"));
  }
};

module.exports = authenticate;
