import express from 'express';
import {
  getMyActivity,
  getMyActivitySummary,
  trackActivity,
} from '../controllers/activityController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// All customer activity routes require authenticated customer role.
router.use(authenticate, authorizeRoles('customer'));

router.post('/track', trackActivity);
router.get('/my-activity', getMyActivity);
router.get('/my-summary', getMyActivitySummary);

export default router;

