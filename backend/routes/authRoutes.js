import express from 'express';
import {
  adminAccessCheck,
  completeOnboarding,
  customerAccessCheck,
  getMe,
  login,
  logout,
  register,
} from '../controllers/authController.js';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from '../controllers/emailController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import {
  handleValidationErrors,
  loginValidator,
  registerValidator,
} from '../validators/authValidators.js';

const router = express.Router();

// Public authentication endpoints (rate-limited against brute-force attacks)
router.post('/register', authRateLimiter, registerValidator, handleValidationErrors, register);
router.post('/login', authRateLimiter, loginValidator, handleValidationErrors, login);

// Protected authentication endpoints
router.get('/me', authenticate, getMe);
router.post('/logout', authenticate, logout);
router.get('/notification-preferences', authenticate, getNotificationPreferences);
router.patch('/notification-preferences', authenticate, updateNotificationPreferences);
router.patch('/onboarding', authenticate, authorizeRoles('customer'), completeOnboarding);

// Example role-protected endpoints for backend RBAC verification
router.get(
  '/customer-check',
  authenticate,
  authorizeRoles('customer'),
  customerAccessCheck
);
router.get(
  '/admin-check',
  authenticate,
  authorizeRoles('admin'),
  adminAccessCheck
);

export default router;

