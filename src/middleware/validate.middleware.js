'use strict';

/**
 * Zod request validation middleware factory.
 *
 * Usage in routes:
 *   router.post('/', validate(sosSchemas.createSos), sosController.create);
 *
 * Validates req.body against the provided Zod schema.
 * On failure, attaches a formatted error and calls next(err) so the
 * global error handler sends a consistent 400 response.
 */
const validate = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body);

  if (!result.success) {
    const details = result.error.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
    }));

    const err = new Error('Validation failed');
    err.isValidationError = true;
    err.details = details;
    return next(err);
  }

  // Replace req.body with the parsed (and potentially coerced) value
  req.body = result.data;
  return next();
};

module.exports = validate;
