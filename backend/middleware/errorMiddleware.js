import { env } from '../config/env.js';

/**
 * Centralized error-handling middleware.
 * Returns a consistent JSON error structure without leaking secrets or
 * production stack traces.
 */
export function errorMiddleware(err, _req, res, _next) {
  let statusCode = err.statusCode || (res.statusCode >= 400 ? res.statusCode : 500);
  let code = err.code || 'INTERNAL_SERVER_ERROR';
  let message = err.message || 'An unexpected server error occurred.';

  // Handle malformed JSON request bodies produced by express.json()
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Invalid JSON payload in request body.';
  } else if (err.type === 'entity.too.large') {
    statusCode = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request payload exceeds the allowed size limit.';
  } else if (err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_RESOURCE';
    message = 'A record with this unique value already exists.';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message =
      Object.values(err.errors || {})[0]?.message || 'Validation failed.';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_ID';
    message = 'Invalid identifier format.';
  } else if (code === 'CORS_ORIGIN_DENIED') {
    statusCode = 403;
  }

  // Avoid exposing raw internal error details in production
  if (env.isProduction && statusCode >= 500) {
    message = 'Internal server error.';
  }

  if (!env.isProduction && statusCode >= 500) {
    console.error(`[ERROR] ${err.stack || err.message}`);
  }

  const responseBody = {
    success: false,
    message,
    error: {
      code,
      statusCode,
    },
  };

  if (!env.isProduction && err.stack) {
    responseBody.error.stack = err.stack;
  }

  res.status(statusCode).json(responseBody);
}

