import { recordAction } from '../services/activityService.js';

/**
 * Reusable Express middleware to record a standardized customer activity event
 * only after a request finishes with a 2xx response.
 */
export function trackServerActivity(actionKey, metadataBuilder = null) {
  return (req, res, next) => {
    res.on('finish', () => {
      if (
        res.statusCode >= 200 &&
        res.statusCode < 300 &&
        req.user?.id &&
        req.user.role === 'customer'
      ) {
        const metadata =
          typeof metadataBuilder === 'function' ? metadataBuilder(req) : {};
        recordAction(req.user.id, actionKey, metadata).catch(() => {});
      }
    });
    next();
  };
}

