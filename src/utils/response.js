'use strict';

/**
 * Uniform JSON response helpers.
 * Every controller uses these so the API shape is consistent.
 *
 * Success:  { success: true,  data: <payload>,       message: <optional> }
 * Error:    { success: false, error: <message>,       details: <optional> }
 */

const sendSuccess = (data = null, message = null) => {
  const body = { success: true };
  if (message) body.message = message;
  body.data = data;
  return body;
};

const sendError = (error = 'Something went wrong', details = null) => {
  const body = { success: false, error };
  if (details) body.details = details;
  return body;
};

module.exports = { sendSuccess, sendError };
