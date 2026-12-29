import express from 'express';
import {
  cancelSubscription,
  changePlan,
  createCheckoutSession,
  getMySubscription,
  getPlans,
  resumeSubscription,
} from '../controllers/subscriptionController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { handleValidationErrors } from '../validators/authValidators.js';
import { planSelectionValidator } from '../validators/subscriptionValidators.js';

const router = express.Router();

// Public plan catalog (no auth required so PricingPage can render backend prices)
router.get('/plans', getPlans);

// Customer-only subscription endpoints
router.post(
  '/checkout',
  authenticate,
  authorizeRoles('customer'),
  planSelectionValidator,
  handleValidationErrors,
  createCheckoutSession
);
router.get(
  '/my-subscription',
  authenticate,
  authorizeRoles('customer'),
  getMySubscription
);
router.post(
  '/cancel',
  authenticate,
  authorizeRoles('customer'),
  cancelSubscription
);
router.post(
  '/resume',
  authenticate,
  authorizeRoles('customer'),
  resumeSubscription
);
router.post(
  '/change-plan',
  authenticate,
  authorizeRoles('customer'),
  planSelectionValidator,
  handleValidationErrors,
  changePlan
);

export default router;

