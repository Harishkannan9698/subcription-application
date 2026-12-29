import { findPlanByStripePriceId } from '../config/plans.js';
import { Invoice } from '../models/Invoice.js';
import { Subscription } from '../models/Subscription.js';
import { User } from '../models/User.js';

function unixToDate(seconds) {
  if (!seconds || typeof seconds !== 'number') return null;
  return new Date(seconds * 1000);
}

/**
 * Stripe stores period dates at the subscription level in older API versions
 * and on items.data[0] in newer API versions — handle both cleanly.
 */
function extractPeriodDates(stripeSub) {
  const firstItem = stripeSub?.items?.data?.[0];
  return {
    currentPeriodStart: unixToDate(
      stripeSub.current_period_start ?? firstItem?.current_period_start
    ),
    currentPeriodEnd: unixToDate(
      stripeSub.current_period_end ?? firstItem?.current_period_end
    ),
  };
}

/**
 * Resolves the Stripe customer ID for an authenticated user, creating one
 * on Stripe only if absent (with an idempotency key to prevent duplicates).
 */
export async function getOrCreateStripeCustomer(stripe, user) {
  if (user.stripeCustomerId) {
    return user.stripeCustomerId;
  }

  const freshUser = await User.findById(user.id || user._id);
  if (!freshUser) {
    const error = new Error('Authenticated user record not found.');
    error.statusCode = 404;
    error.code = 'USER_NOT_FOUND';
    throw error;
  }

  if (freshUser.stripeCustomerId) {
    return freshUser.stripeCustomerId;
  }

  const customer = await stripe.customers.create(
    {
      email: freshUser.email,
      name: freshUser.name,
      metadata: {
        userId: freshUser._id.toString(),
      },
    },
    {
      idempotencyKey: `subscribebox-customer-${freshUser._id.toString()}`,
    }
  );

  freshUser.stripeCustomerId = customer.id;
  await freshUser.save({ validateBeforeSave: false });

  return customer.id;
}

/**
 * Synchronizes a Stripe Subscription object into MongoDB as the single record
 * keyed by stripeSubscriptionId. Stripe remains the billing source of truth.
 */
export async function syncSubscriptionFromStripe(stripeSub, fallbackUserId = null) {
  if (!stripeSub?.id) {
    return null;
  }

  const stripeCustomerId =
    typeof stripeSub.customer === 'string'
      ? stripeSub.customer
      : stripeSub.customer?.id || '';

  const existing = await Subscription.findOne({ stripeSubscriptionId: stripeSub.id });

  // Determine owning MongoDB user safely from metadata, existing subscription, or customer ID.
  let userId =
    stripeSub.metadata?.userId ||
    fallbackUserId ||
    existing?.user?.toString() ||
    null;

  if (!userId && stripeCustomerId) {
    const userDoc = await User.findOne({ stripeCustomerId });
    userId = userDoc?._id?.toString() || null;
  }

  if (!userId) {
    console.warn(
      `[STRIPE SYNC] Could not resolve MongoDB user for subscription ${stripeSub.id}.`
    );
    return null;
  }

  const priceId = stripeSub.items?.data?.[0]?.price?.id || existing?.stripePriceId || '';
  const priceLookup = findPlanByStripePriceId(priceId);
  const planId =
    priceLookup?.planId ||
    stripeSub.metadata?.planId ||
    existing?.planId ||
    'starter';
  const billingInterval =
    priceLookup?.billingInterval ||
    stripeSub.metadata?.billingInterval ||
    stripeSub.items?.data?.[0]?.price?.recurring?.interval ||
    existing?.billingInterval ||
    'month';

  const { currentPeriodStart, currentPeriodEnd } = extractPeriodDates(stripeSub);

  const updated = await Subscription.findOneAndUpdate(
    { stripeSubscriptionId: stripeSub.id },
    {
      $set: {
        user: userId,
        stripeCustomerId,
        stripeSubscriptionId: stripeSub.id,
        stripePriceId: priceId,
        planId,
        billingInterval: billingInterval === 'year' ? 'year' : 'month',
        status: stripeSub.status,
        trialStart: unixToDate(stripeSub.trial_start),
        trialEnd: unixToDate(stripeSub.trial_end),
        currentPeriodStart,
        currentPeriodEnd,
        cancelAtPeriodEnd: Boolean(stripeSub.cancel_at_period_end),
        canceledAt: unixToDate(stripeSub.canceled_at),
      },
    },
    {
      upsert: true,
      returnDocument: 'after',
      runValidators: true,
    }
  );

  // Backfill stripeCustomerId on User if missing or empty.
  if (stripeCustomerId) {
    await User.updateOne(
      {
        _id: userId,
        $or: [
          { stripeCustomerId: null },
          { stripeCustomerId: '' },
          { stripeCustomerId: { $exists: false } },
        ],
      },
      { $set: { stripeCustomerId } }
    );
  }

  return updated;
}

const INVOICE_STATUS_RANK = {
  draft: 1,
  open: 2,
  paid: 3,
  void: 3,
  uncollectible: 3,
};

/**
 * Synchronizes a real Stripe Invoice object into MongoDB keyed by stripeInvoiceId.
 * Handles out-of-order webhook deliveries and never invents fake invoices.
 */
export async function syncInvoiceFromStripe(stripeInvoice, stripeClient = null) {
  if (!stripeInvoice?.id) {
    return null;
  }

  let fullInvoice = stripeInvoice;

  // Retrieve full invoice from Stripe when key fields (like PDF/hosted URL or customer) are missing.
  if (
    stripeClient &&
    (!fullInvoice.customer ||
      (!fullInvoice.invoice_pdf && ['paid', 'open', 'uncollectible'].includes(fullInvoice.status)))
  ) {
    try {
      fullInvoice = await stripeClient.invoices.retrieve(stripeInvoice.id);
    } catch (error) {
      console.warn(
        `[STRIPE SYNC] Could not retrieve full invoice ${stripeInvoice.id}: ${error.message}`
      );
    }
  }

  const stripeCustomerId =
    typeof fullInvoice.customer === 'string'
      ? fullInvoice.customer
      : fullInvoice.customer?.id || '';

  const stripeSubscriptionId =
    typeof fullInvoice.subscription === 'string'
      ? fullInvoice.subscription
      : fullInvoice.subscription?.id ||
        fullInvoice.parent?.subscription_details?.subscription ||
        null;

  let subscriptionDoc = null;
  if (stripeSubscriptionId) {
    subscriptionDoc = await Subscription.findOne({ stripeSubscriptionId });
  }

  let userId = subscriptionDoc?.user?.toString() || null;
  if (!userId && stripeCustomerId) {
    const userDoc = await User.findOne({ stripeCustomerId });
    userId = userDoc?._id?.toString() || null;
  }

  if (!userId) {
    console.warn(
      `[STRIPE SYNC] Could not resolve MongoDB user for invoice ${fullInvoice.id}.`
    );
    return null;
  }

  const existing = await Invoice.findOne({ stripeInvoiceId: fullInvoice.id });
  const incomingStatus = (fullInvoice.status || 'open').toLowerCase();

  // Prevent out-of-order webhook delivery from regressing a terminal status back to draft/open.
  let finalStatus = incomingStatus;
  if (
    existing &&
    (INVOICE_STATUS_RANK[existing.status] || 0) > (INVOICE_STATUS_RANK[incomingStatus] || 0)
  ) {
    finalStatus = existing.status;
  }

  const firstLinePeriod = fullInvoice.lines?.data?.[0]?.period;
  const periodStart = unixToDate(fullInvoice.period_start ?? firstLinePeriod?.start);
  const periodEnd = unixToDate(fullInvoice.period_end ?? firstLinePeriod?.end);
  const paidAtSeconds = fullInvoice.status_transitions?.paid_at;

  return Invoice.findOneAndUpdate(
    { stripeInvoiceId: fullInvoice.id },
    {
      $set: {
        user: userId,
        subscription: subscriptionDoc?._id || existing?.subscription || null,
        stripeInvoiceId: fullInvoice.id,
        invoiceNumber: fullInvoice.number || existing?.invoiceNumber || null,
        amountDue:
          typeof fullInvoice.amount_due === 'number'
            ? fullInvoice.amount_due / 100
            : existing?.amountDue ?? 0,
        amountPaid:
          typeof fullInvoice.amount_paid === 'number'
            ? fullInvoice.amount_paid / 100
            : existing?.amountPaid ?? 0,
        currency: (fullInvoice.currency || existing?.currency || 'usd').toLowerCase(),
        status: finalStatus,
        hostedInvoiceUrl:
          fullInvoice.hosted_invoice_url || existing?.hostedInvoiceUrl || null,
        invoicePdfUrl: fullInvoice.invoice_pdf || existing?.invoicePdfUrl || null,
        billingReason: fullInvoice.billing_reason || existing?.billingReason || null,
        periodStart: periodStart || existing?.periodStart || null,
        periodEnd: periodEnd || existing?.periodEnd || null,
        paidAt: unixToDate(paidAtSeconds) || existing?.paidAt || null,
      },
    },
    {
      upsert: true,
      returnDocument: 'after',
      runValidators: true,
    }
  );
}

