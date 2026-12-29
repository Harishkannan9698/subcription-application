import express from 'express';
import {
  getAdminActivity,
  getAdminActivitySummary,
  getAdminUserActivity,
} from '../controllers/activityController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// All admin activity routes require authenticated admin role.
router.use(authenticate, authorizeRoles('admin'));

// Mount /summary before /:userId so "summary" is not parsed as an ObjectId.
router.get('/summary', getAdminActivitySummary);
router.get('/', getAdminActivity);
router.get('/:userId', getAdminUserActivity);

export default router;

