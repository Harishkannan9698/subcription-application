import express from 'express';
import {
  getInvoiceById,
  getInvoicePdf,
  getMyInvoices,
} from '../controllers/invoiceController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// All customer invoice routes require authenticated customer role.
router.use(authenticate, authorizeRoles('customer'));

router.get('/my-invoices', getMyInvoices);
router.get('/:invoiceId/pdf', getInvoicePdf);
router.get('/:invoiceId', getInvoiceById);

export default router;

