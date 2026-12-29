import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

function assertJwtSecret() {
  if (!env.jwtSecret) {
    const error = new Error(
      'JWT_SECRET is not configured on the server. Set it in backend/.env.'
    );
    error.statusCode = 500;
    error.code = 'JWT_CONFIG_MISSING';
    throw error;
  }
}

/**
 * Signs a short-lived Bearer JWT containing only the user ID and role claim.
 * Authorization middleware still loads the live user record from MongoDB.
 */
export function generateToken(user) {
  assertJwtSecret();

  return jwt.sign(
    {
      sub: user._id ? user._id.toString() : user.id,
      role: user.role,
    },
    env.jwtSecret,
    {
      expiresIn: env.jwtExpiresIn,
    }
  );
}

/**
 * Verifies JWT signature and expiration. Throws JsonWebTokenError or TokenExpiredError on failure.
 */
export function verifyToken(token) {
  assertJwtSecret();
  return jwt.verify(token, env.jwtSecret);
}

