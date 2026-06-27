'use strict';

/**
 * Shared constants for the SOS service.
 * Import from here instead of hardcoding strings across files.
 */

const ROLES = {
  TOURIST: 'TOURIST',
  STATION_STAFF: 'STATION_STAFF',
  RPF: 'RPF',
  ADMIN: 'ADMIN',
};

// Roles that can manage SOS tickets on the authority dashboard
const AUTHORITY_ROLES = [ROLES.STATION_STAFF, ROLES.RPF, ROLES.ADMIN];

const EMERGENCY_TYPES = {
  MEDICAL: 'MEDICAL',
  SECURITY: 'SECURITY',
  WOMAN_SAFETY: 'WOMAN_SAFETY',
  LOST_CHILD: 'LOST_CHILD',
  FIRE: 'FIRE',
  OTHER: 'OTHER',
};

const SOS_STATUS = {
  OPEN: 'OPEN',
  ACKNOWLEDGED: 'ACKNOWLEDGED',
  IN_PROGRESS: 'IN_PROGRESS',
  RESOLVED: 'RESOLVED',
  CANCELLED: 'CANCELLED',
};

// Terminal statuses — no further transitions allowed
const TERMINAL_STATUSES = [SOS_STATUS.RESOLVED, SOS_STATUS.CANCELLED];

/**
 * Valid forward transitions for each status.
 * Any move not in this map is rejected.
 */
const VALID_TRANSITIONS = {
  [SOS_STATUS.OPEN]: [SOS_STATUS.ACKNOWLEDGED, SOS_STATUS.CANCELLED],
  [SOS_STATUS.ACKNOWLEDGED]: [SOS_STATUS.IN_PROGRESS],
  [SOS_STATUS.IN_PROGRESS]: [SOS_STATUS.RESOLVED],
  [SOS_STATUS.RESOLVED]: [],
  [SOS_STATUS.CANCELLED]: [],
};

module.exports = {
  ROLES,
  AUTHORITY_ROLES,
  EMERGENCY_TYPES,
  SOS_STATUS,
  TERMINAL_STATUSES,
  VALID_TRANSITIONS,
};
