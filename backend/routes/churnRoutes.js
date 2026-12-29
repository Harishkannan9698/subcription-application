import express from 'express';
import {
  getChurnCustomerDetails,
  getChurnList,
  getChurnSummary,
  runManualAssessment,
} from '../controllers/churnController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// All churn endpoints are strictly admin-only.
router.use(authenticate, authorizeRoles('admin'));

// Mount static paths before /:userId.
router.get('/summary', getChurnSummary);
router.post('/run-assessment', runManualAssessment);
router.get('/', getChurnList);
router.get('/:userId', getChurnCustomerDetails);

export default router;

