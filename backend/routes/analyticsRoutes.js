import express from 'express';
import {
  churn,
  customers,
  overview,
  recentActivity,
  revenue,
  subscriptions,
} from '../controllers/analyticsController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// All analytics endpoints are strictly admin-only.
router.use(authenticate, authorizeRoles('admin'));

router.get('/overview', overview);
router.get('/revenue', revenue);
router.get('/customers', customers);
router.get('/subscriptions', subscriptions);
router.get('/churn', churn);
router.get('/recent-activity', recentActivity);

export default router;

