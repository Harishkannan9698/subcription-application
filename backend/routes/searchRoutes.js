import express from 'express';
import { adminGlobalSearch } from '../controllers/searchController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// Strictly admin-only global search.
router.get('/', authenticate, authorizeRoles('admin'), adminGlobalSearch);

export default router;

