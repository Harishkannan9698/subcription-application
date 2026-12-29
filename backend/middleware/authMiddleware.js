import { User } from '../models/User.js';
import { verifyToken } from '../utils/tokenUtils.js';

/**
 * Verifies the Bearer JWT from the Authorization header, reloads the user
 * from MongoDB so deactivated accounts and role changes apply immediately,
 * and attaches the safe user object to req.user.
 */
export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
        error: {
          code: 'TOKEN_MISSING',
          statusCode: 401,
        },
      });
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication token is missing.',
        error: {
          code: 'TOKEN_MISSING',
          statusCode: 401,
        },
      });
    }

    const decoded = verifyToken(token);
    const user = await User.findById(decoded.sub);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Account associated with this token no longer exists.',
        error: {
          code: 'INVALID_TOKEN',
          statusCode: 401,
        },
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account is inactive. Please contact support.',
        error: {
          code: 'ACCOUNT_INACTIVE',
          statusCode: 403,
        },
      });
    }

    // Never trust role claims sent by the client — use the database record.
    req.user = user.toSafeObject();
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please log in again.',
        error: {
          code: 'TOKEN_EXPIRED',
          statusCode: 401,
        },
      });
    }

    if (error.name === 'JsonWebTokenError' || error.name === 'NotBeforeError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token.',
        error: {
          code: 'INVALID_TOKEN',
          statusCode: 401,
        },
      });
    }

    return next(error);
  }
}

