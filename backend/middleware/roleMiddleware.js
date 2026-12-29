/**
 * Reusable role-based authorization middleware.
 * Must always be registered AFTER authenticate middleware.
 */
export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
        error: {
          code: 'UNAUTHENTICATED',
          statusCode: 401,
        },
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You do not have permission for this resource.',
        error: {
          code: 'FORBIDDEN',
          statusCode: 403,
        },
      });
    }

    return next();
  };
}

