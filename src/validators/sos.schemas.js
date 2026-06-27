'use strict';

const { z } = require('zod');
const { EMERGENCY_TYPES, SOS_STATUS } = require('../utils/constants');

/**
 * Zod schemas for every request body that needs validation.
 * Imported by routes and passed to the validate() middleware.
 */

// POST /api/sos  — passenger creates an SOS request
const createSos = z.object({
  station_code: z.string().min(1).max(10).optional(),
  platform_number: z.string().max(5).optional(),
  emergency_type: z.enum(Object.values(EMERGENCY_TYPES), {
    errorMap: () => ({
      message: `emergency_type must be one of: ${Object.values(EMERGENCY_TYPES).join(', ')}`,
    }),
  }),
  description: z.string().max(1000).optional(),
});

// PATCH /api/sos/:id/status  — authority updates status freely (within transition rules)
const updateStatus = z.object({
  status: z.enum(Object.values(SOS_STATUS), {
    errorMap: () => ({
      message: `status must be one of: ${Object.values(SOS_STATUS).join(', ')}`,
    }),
  }),
  note: z.string().max(500).optional(),
});

// PATCH /api/sos/:id/acknowledge  — authority acknowledges an OPEN request
const acknowledgeBody = z.object({
  note: z.string().max(500).optional(),
});

// PATCH /api/sos/:id/resolve  — authority marks as RESOLVED
const resolveBody = z.object({
  note: z.string().max(500).optional(),
});

// PATCH /api/sos/:id/cancel  — passenger cancels their own OPEN request
const cancelBody = z.object({
  note: z.string().max(500).optional(),
});

module.exports = {
  createSos,
  updateStatus,
  acknowledgeBody,
  resolveBody,
  cancelBody,
};
