// src/middleware/error.middleware.js — Global error handler
//
// This middleware catches any error that was passed to next(err) or thrown
// inside an async route handler (when wrapped with express-async-errors
// or a try/catch that calls next(error)).
//
// It runs AFTER all routes because it is registered last in app.js.
//
// Learning point: Express identifies an error-handling middleware by its
// four parameters: (err, req, res, next). This signature is MANDATORY.

const { sendError } = require('../utils/response');

const errorHandler = (err, req, res, next) => {
  console.error(`\n❗ Error: ${err.message}`);
  if (process.env.NODE_ENV === 'development') {
    console.error(err.stack);
  }

  // Mongoose Validation Error (e.g. required field missing, invalid type)
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return sendError(res, 400, messages.join(', '));
  }

  // Mongoose Duplicate Key Error (e.g. duplicate ISBN or email)
  // MongoDB error code 11000 = duplicate key
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return sendError(res, 409, `A record with this ${field} already exists.`);
  }

  // Mongoose CastError (e.g. invalid ObjectId format in a URL param)
  if (err.name === 'CastError') {
    return sendError(res, 400, `Invalid value for field: ${err.path}`);
  }

  // All other errors — treat as an internal server error
  return sendError(res, err.statusCode || 500, err.message || 'Internal Server Error');
};

module.exports = errorHandler;
