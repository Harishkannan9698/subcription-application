import Stripe from 'stripe';
import { env } from './env.js';

let stripeInstance = null;

/**
 * Returns whether Stripe test mode secret key is configured.
 */
export function isStripeConfigured() {
  return Boolean(env.stripeSecretKey && !env.stripeSecretKey.startsWith('sk_live_'));
}

/**
 * Validates Stripe configuration and reports clear missing variable names.
 */
export function validateStripeConfig() {
  const missing = [];

  if (!env.stripeSecretKey) {
    missing.push('STRIPE_SECRET_KEY');
  } else if (env.stripeSecretKey.startsWith('sk_live_')) {
    return {
      isValid: false,
      missing,
      error:
        'Live Stripe key detected. SubscribeBox Step 4 permits Stripe TEST MODE keys (sk_test_*) only.',
    };
  }

  if (missing.length > 0) {
    return {
      isValid: false,
      missing,
      error: `Missing Stripe configuration: ${missing.join(', ')}. Add test-mode credentials to backend/.env.`,
    };
  }

  return { isValid: true, missing: [], error: null };
}

/**
 * Lazily creates and returns the official Stripe SDK instance.
 * Refuses to initialize with a live secret key.
 */
export function getStripeClient() {
  const config = validateStripeConfig();
  if (!config.isValid) {
    const error = new Error(config.error);
    error.statusCode = 503;
    error.code = 'STRIPE_NOT_CONFIGURED';
    throw error;
  }

  if (!stripeInstance) {
    stripeInstance = new Stripe(env.stripeSecretKey, {
      timeout: 15000,
      maxNetworkRetries: 2,
    });
  }

  return stripeInstance;
}

