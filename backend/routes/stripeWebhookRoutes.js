import express from 'express';
import { handleStripeWebhook } from '../controllers/stripeWebhookController.js';

const router = express.Router();

// Note: express.raw({ type: 'application/json' }) is applied when mounting in app.js
// so req.body stays a Buffer for Stripe signature verification.
router.post('/', handleStripeWebhook);

export default router;

