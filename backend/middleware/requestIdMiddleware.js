import crypto from 'node:crypto';

const SAFE_REQ_ID_PATTERN = /^[a-zA-Z0-9._-]{8,64}$/;

/**
 * Attaches a safe correlation ID to every request and echoes it in X-Request-Id
 * so production errors can be traced in logs without exposing stack traces.
 */
export function requestIdMiddleware(req, res, next) {
  const incoming = req.headers['x-request-id'];
  const requestId =
    typeof incoming === 'string' && SAFE_REQ_ID_PATTERN.test(incoming)
      ? incoming
      : crypto.randomUUID();

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}

