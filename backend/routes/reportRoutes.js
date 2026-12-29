import express from 'express';
import {
  activityReport,
  churnReport,
  customersReport,
  exportActivityCsv,
  exportChurnCsv,
  exportCustomersCsv,
  exportRevenueCsv,
  exportSubscriptionsCsv,
  revenueReport,
  subscriptionsReport,
} from '../controllers/reportController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// All report and CSV export endpoints are strictly admin-only.
router.use(authenticate, authorizeRoles('admin'));

// Report previews (paginated JSON)
router.get('/customers', customersReport);
router.get('/subscriptions', subscriptionsReport);
router.get('/revenue', revenueReport);
router.get('/churn', churnReport);
router.get('/activity', activityReport);

// Streaming CSV exports (UTF-8, RFC-4180, formula-injection safe)
router.get('/customers/export', exportCustomersCsv);
router.get('/subscriptions/export', exportSubscriptionsCsv);
router.get('/revenue/export', exportRevenueCsv);
router.get('/churn/export', exportChurnCsv);
router.get('/activity/export', exportActivityCsv);

export default router;

