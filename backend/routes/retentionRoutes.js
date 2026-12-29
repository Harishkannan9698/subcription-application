import express from 'express';
import {
  generateForCustomer,
  getRecommendationById,
  getRecommendations,
  getRetentionSummary,
  sendApprovedRetentionEmail,
  updateRecommendation,
} from '../controllers/retentionController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// All AI retention routes are strictly admin-only.
router.use(authenticate, authorizeRoles('admin'));

// Mount static routes before /:recommendationId.
router.get('/summary', getRetentionSummary);
router.post('/generate/:userId', generateForCustomer);
router.get('/', getRecommendations);
router.get('/:recommendationId', getRecommendationById);
router.patch('/:recommendationId', updateRecommendation);
router.post('/:recommendationId/send-email', sendApprovedRetentionEmail);

export default router;

