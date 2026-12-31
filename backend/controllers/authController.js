import { getDatabaseStatus } from '../config/db.js';
import { User } from '../models/User.js';
import { recordAction } from '../services/activityService.js';
import { generateToken } from '../utils/tokenUtils.js';

function ensureDatabaseReady(res) {
  if (getDatabaseStatus() !== 'connected') {
    res.status(503).json({
      success: false,
      message:
        'Database is currently unavailable. Configure a valid MONGODB_URI in backend/.env and try again.',
      error: {
        code: 'DATABASE_UNAVAILABLE',
        statusCode: 503,
      },
    });
    return false;
  }
  return true;
}

/**
 * POST /api/auth/register
 * Always creates a customer account — ignores any role/isActive supplied by the client.
 */
export async function register(req, res, next) {
  try {
    if (!ensureDatabaseReady(res)) return;
    const name = req.body.name.trim();
    const email = req.body.email.trim().toLowerCase();
    const { password } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
        error: {
          code: 'EMAIL_ALREADY_EXISTS',
          statusCode: 409,
        },
      });
    }

    // Security: role is hardcoded to 'customer' so public signups can never elevate privileges.
    const user = await User.create({
      name,
      email,
      password,
      role: 'customer',
      isActive: true,
      lastLoginAt: new Date(),
    });

    const token = generateToken(user);

    return res.status(201).json({
      success: true,
      message: 'Account has been created',
      data: {
        token,
        user: user.toSafeObject(),
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
        error: {
          code: 'EMAIL_ALREADY_EXISTS',
          statusCode: 409,
        },
      });
    }
    return next(error);
  }
}

/**
 * POST /api/auth/login
 * Authenticates existing active users and returns a JWT + safe user object.
 */
export async function login(req, res, next) {
  try {
    if (!ensureDatabaseReady(res)) return;
    const email = req.body.email.trim().toLowerCase();
    const { password } = req.body;

    // Explicitly include password hash for bcrypt verification only.
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
        error: {
          code: 'INVALID_CREDENTIALS',
          statusCode: 401,
        },
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
        error: {
          code: 'INVALID_CREDENTIALS',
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

    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });

    // Record successful customer login activity only (never failed logins or refreshes).
    if (user.role === 'customer') {
      await recordAction(user._id, 'customer_login', { source: 'login_endpoint' });
    }

    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: {
        token,
        user: user.toSafeObject(),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/auth/me
 * Returns the currently authenticated user loaded from MongoDB.
 */
export function getMe(req, res) {
  return res.status(200).json({
    success: true,
    message: 'Authenticated user retrieved.',
    data: {
      user: req.user,
    },
  });
}

/**
 * POST /api/auth/logout
 * Stateless Bearer-token logout: instructs the client to discard the token.
 * Note: true server-side revocation before expiration requires a token denylist/session store.
 */
export function logout(_req, res) {
  return res.status(200).json({
    success: true,
    message:
      'Logged out successfully. Remove the stored Bearer token on the client to end the session.',
    data: {
      revocationNote:
        'JWT Bearer tokens are stateless; full server-side revocation before expiry requires a token blacklist or rotating refresh-token store.',
    },
  });
}

/**
 * GET /api/auth/customer-check
 * Minimal protected endpoint to verify customer-only role authorization.
 */
export function customerAccessCheck(req, res) {
  return res.status(200).json({
    success: true,
    message: 'Customer authorization verified.',
    data: {
      role: req.user.role,
      userId: req.user.id,
    },
  });
}

/**
 * GET /api/auth/admin-check
 * Minimal protected endpoint to verify admin-only role authorization.
 */
export function adminAccessCheck(req, res) {
  return res.status(200).json({
    success: true,
    message: 'Admin authorization verified.',
    data: {
      role: req.user.role,
      userId: req.user.id,
    },
  });
}

/**
 * PATCH /api/auth/onboarding
 * Persists first-time customer onboarding completion (or skip) in MongoDB.
 */
export async function completeOnboarding(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Account not found.',
        error: { code: 'USER_NOT_FOUND', statusCode: 404 },
      });
    }

    if (!user.onboardingCompleted) {
      user.onboardingCompleted = true;
      user.onboardingCompletedAt = new Date();
      await user.save({ validateBeforeSave: false });
    }

    return res.status(200).json({
      success: true,
      message: 'Onboarding status saved.',
      data: { user: user.toSafeObject() },
    });
  } catch (error) {
    return next(error);
  }
}

