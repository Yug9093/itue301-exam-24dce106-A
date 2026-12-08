/**
 * Global Express error handler registered last in the middleware pipeline.
 * Maps Mongoose validation/duplicate-key/cast errors to clean HTTP status codes without leaking stack traces.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Handle malformed JSON bodies from express.json()
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON request body',
    });
  }

  // Handle MongoDB unique index violation (e.g., duplicate email or trackingId)
  if (err.code === 11000) {
    const duplicateField = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      success: false,
      message: `Duplicate value for ${duplicateField}`,
    });
  }

  // Handle Mongoose schema validation errors
  if (err.name === 'ValidationError') {
    const firstMessage = Object.values(err.errors || {})[0]?.message || 'Validation failed';
    return res.status(400).json({
      success: false,
      message: firstMessage,
    });
  }

  // Handle invalid MongoDB ObjectId values
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid ${err.path || 'identifier'} format`,
    });
  }

  const statusCode = err.statusCode || 500;
  const message = statusCode === 500 ? 'Internal server error' : err.message;

  return res.status(statusCode).json({
    success: false,
    message,
  });
}

module.exports = errorHandler;
