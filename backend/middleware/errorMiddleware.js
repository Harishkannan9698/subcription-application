import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

/**
 * Centralized error-handling middleware.
 * Returns a consistent JSON error structure without leaking secrets or
 * production stack traces. Logs structured metadata with requestId.
 */
export function errorMiddleware(err, req, res, _next) {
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

  // Log server errors with safe structured metadata (no secrets/stack leaked to client in prod).
  if (statusCode >= 500) {
    logger.error('api_error', err.message || 'Unhandled server error', {
      requestId: req?.requestId || null,
      code,
      statusCode,
      method: req?.method || null,
      path: req?.originalUrl?.split('?')[0] || null,
    });
  }

  // Avoid exposing raw internal error details in production
  if (env.isProduction && statusCode >= 500) {
    message = 'Internal server error.';
  }

  const responseBody = {
    success: false,
    message,
    error: {
      code,
      statusCode,
      ...(req?.requestId ? { requestId: req.requestId } : {}),
    },
  };

  if (!env.isProduction && err.stack) {
    responseBody.error.stack = err.stack;
  }

  res.status(statusCode).json(responseBody);
}

