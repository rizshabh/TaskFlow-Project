const { validationResult } = require('express-validator');
const { errorResponse } = require('../utils/response');

// Express-validator error handler
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return errorResponse(res, 'Validation failed', 422, errors.array());
  }
  next();
};

// Global error handler
const globalErrorHandler = (err, req, res, next) => {
  console.error(`[${new Date().toISOString()}] ERROR:`, err.stack);

  // Postgres unique violation
  if (err.code === '23505') {
    return errorResponse(res, 'A record with this value already exists', 409);
  }
  // Postgres foreign key violation
  if (err.code === '23503') {
    return errorResponse(res, 'Referenced resource not found', 404);
  }

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error';
  return errorResponse(res, message, statusCode);
};

// 404 handler
const notFound = (req, res) => {
  return errorResponse(res, `Route ${req.originalUrl} not found`, 404);
};

module.exports = { validate, globalErrorHandler, notFound };
