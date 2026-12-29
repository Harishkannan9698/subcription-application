import express from 'express';
import {
  getAdminBillingSummary,
  getAdminInvoiceById,
  getAdminInvoices,
} from '../controllers/invoiceController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// All admin invoice routes require authenticated admin role.
router.use(authenticate, authorizeRoles('admin'));

// Register /summary before /:invoiceId so "summary" is never treated as an ID.
router.get('/summary', getAdminBillingSummary);
router.get('/', getAdminInvoices);
router.get('/:invoiceId', getAdminInvoiceById);

export default router;

