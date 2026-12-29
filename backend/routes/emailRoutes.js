import express from 'express';
import {
  getEmailLogById,
  getEmailLogs,
  getEmailSummary,
  getSmtpStatus,
  retryFailedEmail,
} from '../controllers/emailController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// All admin email endpoints are strictly admin-only.
router.use(authenticate, authorizeRoles('admin'));

// Mount static paths before /:emailLogId.
router.get('/smtp-status', getSmtpStatus);
router.get('/summary', getEmailSummary);
router.get('/', getEmailLogs);
router.get('/:emailLogId', getEmailLogById);
router.post('/:emailLogId/retry', retryFailedEmail);

export default router;

