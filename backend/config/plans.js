import { env } from './env.js';

export const TRIAL_PERIOD_DAYS = 7;

export const VALID_BILLING_INTERVALS = ['month', 'year'];

/**
 * Authoritative subscription plan catalog (single source of truth).
 * Never trust prices or amounts sent by the frontend.
 */
export const PLANS = [
  {
    id: 'starter',
    name: 'Starter',
    tagline: 'Simple subscription control for new projects and small teams.',
    monthlyPrice: 9,
    yearlyPrice: 90,
    yearlySavings: 18,
    currency: 'usd',
    recommended: false,
    badge: null,
    features: [
      'Basic subscription management',
      'Basic usage tracking',
      '7-day free trial included',
    ],
  },
  {
    id: 'professional',
    name: 'Professional',
    tagline: 'Best for growing SaaS teams focused on analytics and retention.',
    monthlyPrice: 19,
    yearlyPrice: 190,
    yearlySavings: 38,
    currency: 'usd',
    recommended: true,
    badge: 'Recommended',
    features: [
      'Advanced subscription management',
      'Detailed usage analytics',
      'Priority support',
      '7-day free trial included',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    tagline: 'Full platform capability with advanced analytics and dedicated support.',
    monthlyPrice: 49,
    yearlyPrice: 490,
    yearlySavings: 98,
    currency: 'usd',
    recommended: false,
    badge: null,
    features: [
      'Advanced analytics',
      'Premium features',
      'Dedicated support',
      '7-day free trial included',
    ],
  },
];

export function getPlanById(planId) {
  if (!planId) return null;
  return PLANS.find((plan) => plan.id === String(planId).toLowerCase()) || null;
}

/**
 * Returns safe plan data for public API responses (no secret keys exposed).
 */
export function getPublicPlans() {
  return PLANS.map((plan) => ({
    ...plan,
    trialPeriodDays: TRIAL_PERIOD_DAYS,
    intervals: {
      month: {
        amount: plan.monthlyPrice,
        interval: 'month',
        configured: Boolean(env.stripePrices[plan.id]?.month),
      },
      year: {
        amount: plan.yearlyPrice,
        interval: 'year',
        savings: plan.yearlySavings,
        monthlyEquivalent: Number((plan.yearlyPrice / 12).toFixed(2)),
        configured: Boolean(env.stripePrices[plan.id]?.year),
      },
    },
  }));
}

/**
 * Resolves the authoritative Stripe Price ID on the backend from env vars.
 */
export function resolveStripePriceId(planId, billingInterval) {
  const normalizedPlan = String(planId || '').toLowerCase();
  const normalizedInterval = String(billingInterval || '').toLowerCase();

  if (!getPlanById(normalizedPlan)) {
    return null;
  }
  if (!VALID_BILLING_INTERVALS.includes(normalizedInterval)) {
    return null;
  }

  return env.stripePrices[normalizedPlan]?.[normalizedInterval] || '';
}

/**
 * Reverse lookup used when syncing Stripe webhook events into MongoDB.
 */
export function findPlanByStripePriceId(priceId) {
  if (!priceId) return null;

  for (const plan of PLANS) {
    const prices = env.stripePrices[plan.id];
    if (prices?.month === priceId) {
      return { planId: plan.id, billingInterval: 'month' };
    }
    if (prices?.year === priceId) {
      return { planId: plan.id, billingInterval: 'year' };
    }
  }

  return null;
}

