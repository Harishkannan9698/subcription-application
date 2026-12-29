import { env } from '../config/env.js';
import {
  getPlanById,
  getPublicPlans,
  resolveStripePriceId,
  TRIAL_PERIOD_DAYS,
} from '../config/plans.js';
import { getStripeClient } from '../config/stripe.js';
import { Invoice } from '../models/Invoice.js';
import { Subscription } from '../models/Subscription.js';
import { recordAction } from '../services/activityService.js';
import {
  getOrCreateStripeCustomer,
  syncSubscriptionFromStripe,
} from '../services/stripeSyncService.js';

const BLOCKING_STATUSES = ['trialing', 'active', 'past_due', 'incomplete'];

function handleStripeError(error, res, next) {
  if (error?.type && error.type.startsWith('Stripe')) {
    return res.status(error.statusCode || 502).json({
      success: false,
      message: error.message || 'Stripe request failed. Please try again.',
      error: {
        code: error.code || 'STRIPE_ERROR',
        statusCode: error.statusCode || 502,
      },
    });
  }
  return next(error);
}

/**
 * GET /api/subscriptions/plans
 * Public endpoint returning authoritative backend plan configuration.
 */
export function getPlans(_req, res) {
  return res.status(200).json({
    success: true,
    message: 'Subscription plans retrieved.',
    data: {
      plans: getPublicPlans(),
      trialPeriodDays: TRIAL_PERIOD_DAYS,
    },
  });
}

/**
 * POST /api/subscriptions/checkout
 * Creates a Stripe Checkout Session in subscription mode with a 7-day trial.
 * Resolves the Stripe Price ID exclusively on the backend.
 */
export async function createCheckoutSession(req, res, next) {
  try {
    const planId = req.body.planId.toLowerCase();
    const billingInterval = req.body.billingInterval.toLowerCase();

    const plan = getPlanById(planId);
    if (!plan) {
      return res.status(400).json({
        success: false,
        message: 'Invalid subscription plan.',
        error: { code: 'INVALID_PLAN', statusCode: 400 },
      });
    }

    const priceId = resolveStripePriceId(planId, billingInterval);
    if (!priceId) {
      return res.status(503).json({
        success: false,
        message: `Stripe Price ID is not configured for ${plan.name} (${billingInterval}). Add it to backend/.env.`,
        error: { code: 'STRIPE_PRICE_NOT_CONFIGURED', statusCode: 503 },
      });
    }

    // Prevent accidental duplicate active/trialing subscriptions.
    const existing = await Subscription.findOne({
      user: req.user.id,
      status: { $in: BLOCKING_STATUSES },
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message:
          'You already have an active or pending subscription. Use plan change instead of starting a second checkout.',
        error: {
          code: 'SUBSCRIPTION_ALREADY_EXISTS',
          statusCode: 409,
        },
      });
    }

    const stripe = getStripeClient();
    const stripeCustomerId = await getOrCreateStripeCustomer(stripe, req.user);

    // Double-check Stripe URL base safely from validated env config.
    const frontendBase = new URL(env.frontendUrl).origin;

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: stripeCustomerId,
      line_items: [{ price: priceId, quantity: 1 }],
      subscription_data: {
        trial_period_days: TRIAL_PERIOD_DAYS,
        metadata: {
          userId: req.user.id,
          planId,
          billingInterval,
        },
      },
      metadata: {
        userId: req.user.id,
        planId,
        billingInterval,
      },
      allow_promotion_codes: false,
      success_url: `${frontendBase}/customer/subscription/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${frontendBase}/customer/subscription/cancel`,
    });

    await recordAction(req.user.id, 'started_checkout', { planId, billingInterval });

    return res.status(200).json({
      success: true,
      message: 'Checkout session created.',
      data: {
        sessionId: session.id,
        url: session.url,
      },
    });
  } catch (error) {
    return handleStripeError(error, res, next);
  }
}

/**
 * GET /api/subscriptions/my-subscription
 * Returns the authenticated customer's latest subscription record and real invoices.
 */
export async function getMySubscription(req, res, next) {
  try {
    const subscription = await Subscription.findOne({ user: req.user.id }).sort({
      createdAt: -1,
    });

    const invoices = await Invoice.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .limit(25);

    const plan = subscription ? getPlanById(subscription.planId) : null;

    return res.status(200).json({
      success: true,
      message: subscription
        ? 'Subscription retrieved.'
        : 'No subscription found for this account.',
      data: {
        subscription: subscription ? subscription.toSafeObject() : null,
        plan,
        invoices: invoices.map((inv) => inv.toSafeObject()),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/subscriptions/cancel
 * Schedules cancellation at the end of the current billing period in Stripe.
 */
export async function cancelSubscription(req, res, next) {
  try {
    const subscription = await Subscription.findOne({
      user: req.user.id,
      status: { $in: ['trialing', 'active', 'past_due'] },
    }).sort({ createdAt: -1 });

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'No active or trialing subscription found to cancel.',
        error: { code: 'SUBSCRIPTION_NOT_FOUND', statusCode: 404 },
      });
    }

    if (subscription.cancelAtPeriodEnd) {
      return res.status(400).json({
        success: false,
        message: 'Subscription is already scheduled to cancel at period end.',
        error: { code: 'ALREADY_CANCELING', statusCode: 400 },
      });
    }

    const stripe = getStripeClient();
    const updatedStripeSub = await stripe.subscriptions.update(
      subscription.stripeSubscriptionId,
      { cancel_at_period_end: true }
    );

    const synced = await syncSubscriptionFromStripe(updatedStripeSub, req.user.id);
    await recordAction(req.user.id, 'scheduled_cancellation', {
      planId: subscription.planId,
    });

    return res.status(200).json({
      success: true,
      message:
        'Subscription scheduled to cancel at the end of the current billing period.',
      data: {
        subscription: synced ? synced.toSafeObject() : subscription.toSafeObject(),
      },
    });
  } catch (error) {
    return handleStripeError(error, res, next);
  }
}

/**
 * POST /api/subscriptions/resume
 * Resumes an active or trialing subscription previously scheduled to cancel.
 */
export async function resumeSubscription(req, res, next) {
  try {
    const subscription = await Subscription.findOne({
      user: req.user.id,
      status: { $in: ['trialing', 'active'] },
    }).sort({ createdAt: -1 });

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'No resumable subscription found for this account.',
        error: { code: 'SUBSCRIPTION_NOT_FOUND', statusCode: 404 },
      });
    }

    if (!subscription.cancelAtPeriodEnd) {
      return res.status(400).json({
        success: false,
        message: 'This subscription is not scheduled for cancellation.',
        error: { code: 'NOT_SCHEDULED_TO_CANCEL', statusCode: 400 },
      });
    }

    const stripe = getStripeClient();
    const updatedStripeSub = await stripe.subscriptions.update(
      subscription.stripeSubscriptionId,
      { cancel_at_period_end: false }
    );

    const synced = await syncSubscriptionFromStripe(updatedStripeSub, req.user.id);
    await recordAction(req.user.id, 'resumed_subscription', {
      planId: subscription.planId,
    });

    return res.status(200).json({
      success: true,
      message: 'Subscription resumed successfully.',
      data: {
        subscription: synced ? synced.toSafeObject() : subscription.toSafeObject(),
      },
    });
  } catch (error) {
    return handleStripeError(error, res, next);
  }
}

/**
 * POST /api/subscriptions/change-plan
 * Upgrades or downgrades an active/trialing subscription via Stripe API.
 * Proration behavior:
 * - During a free trial ("trialing"): 'none' (no charge or proration occurs while trialing).
 * - After trial ("active"): 'create_prorations' (Stripe credits unused time and bills difference on next invoice).
 */
export async function changePlan(req, res, next) {
  try {
    const planId = req.body.planId.toLowerCase();
    const billingInterval = req.body.billingInterval.toLowerCase();

    const targetPriceId = resolveStripePriceId(planId, billingInterval);
    if (!targetPriceId) {
      return res.status(503).json({
        success: false,
        message: `Stripe Price ID is not configured for ${planId} (${billingInterval}).`,
        error: { code: 'STRIPE_PRICE_NOT_CONFIGURED', statusCode: 503 },
      });
    }

    const subscription = await Subscription.findOne({
      user: req.user.id,
      status: { $in: ['trialing', 'active'] },
    }).sort({ createdAt: -1 });

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: 'No active or trialing subscription found to change.',
        error: { code: 'SUBSCRIPTION_NOT_FOUND', statusCode: 404 },
      });
    }

    if (subscription.stripePriceId === targetPriceId) {
      return res.status(400).json({
        success: false,
        message: 'You are already subscribed to this plan and billing interval.',
        error: { code: 'SAME_PLAN_SELECTED', statusCode: 400 },
      });
    }

    const stripe = getStripeClient();
    const currentStripeSub = await stripe.subscriptions.retrieve(
      subscription.stripeSubscriptionId
    );
    const subscriptionItemId = currentStripeSub.items?.data?.[0]?.id;

    if (!subscriptionItemId) {
      return res.status(502).json({
        success: false,
        message: 'Could not locate Stripe subscription item for update.',
        error: { code: 'STRIPE_ITEM_MISSING', statusCode: 502 },
      });
    }

    const prorationBehavior =
      currentStripeSub.status === 'trialing' ? 'none' : 'create_prorations';

    const updatedStripeSub = await stripe.subscriptions.update(
      subscription.stripeSubscriptionId,
      {
        items: [{ id: subscriptionItemId, price: targetPriceId }],
        proration_behavior: prorationBehavior,
        cancel_at_period_end: false,
        metadata: {
          ...currentStripeSub.metadata,
          userId: req.user.id,
          planId,
          billingInterval,
        },
      }
    );

    const synced = await syncSubscriptionFromStripe(updatedStripeSub, req.user.id);
    await recordAction(req.user.id, 'requested_plan_change', {
      planId,
      billingInterval,
    });

    return res.status(200).json({
      success: true,
      message: `Subscription updated to ${planId} (${billingInterval}).`,
      data: {
        subscription: synced ? synced.toSafeObject() : subscription.toSafeObject(),
        prorationBehavior,
      },
    });
  } catch (error) {
    return handleStripeError(error, res, next);
  }
}

