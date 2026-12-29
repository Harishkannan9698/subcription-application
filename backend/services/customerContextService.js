import { ChurnRisk } from '../models/ChurnRisk.js';
import { Invoice } from '../models/Invoice.js';
import { Subscription } from '../models/Subscription.js';
import { User } from '../models/User.js';
import { ELIGIBLE_SUBSCRIPTION_STATUSES } from '../utils/churnConstants.js';

/**
 * Builds a concise, PII-minimized, secret-free context object for Gemini.
 * Excludes passwords, tokens, email addresses, payment cards, and secrets.
 */
export async function buildCustomerRetentionContext(userId) {
  const [user, subscription, latestChurn, openInvoices] = await Promise.all([
    User.findById(userId).select('name role lastLoginAt'),
    Subscription.findOne({
      user: userId,
      status: { $in: ELIGIBLE_SUBSCRIPTION_STATUSES },
    }).sort({ createdAt: -1 }),
    ChurnRisk.findOne({ user: userId, isLatest: true }),
    Invoice.find({
      user: userId,
      status: { $in: ['open', 'uncollectible', 'paid'] },
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('status amountDue amountPaid currency createdAt'),
  ]);

  if (!user || user.role !== 'customer') {
    const error = new Error('Customer account not found.');
    error.statusCode = 404;
    error.code = 'USER_NOT_FOUND';
    throw error;
  }

  if (!subscription) {
    const error = new Error(
      'Customer does not have an eligible subscription (trialing, active, or past_due).'
    );
    error.statusCode = 400;
    error.code = 'SUBSCRIPTION_NOT_ELIGIBLE';
    throw error;
  }

  if (!latestChurn) {
    const error = new Error(
      'No churn risk assessment exists for this customer yet. Run a churn assessment first.'
    );
    error.statusCode = 404;
    error.code = 'CHURN_ASSESSMENT_NOT_FOUND';
    throw error;
  }

  const failedInvoices = openInvoices.filter((inv) =>
    ['open', 'uncollectible'].includes(inv.status)
  );
  const latestInvoice = openInvoices[0] || null;

  const customerContext = {
    customerName: user.name,
    subscriptionPlan: subscription.planId,
    subscriptionStatus: subscription.status,
    billingInterval: subscription.billingInterval,
    cancelAtPeriodEnd: Boolean(subscription.cancelAtPeriodEnd),
    riskScore: latestChurn.riskScore,
    riskLevel: latestChurn.riskLevel,
    triggeredRules: latestChurn.triggeredRules || [],
    lastLoginDate: latestChurn.lastLoginAt
      ? latestChurn.lastLoginAt.toISOString().split('T')[0]
      : null,
    recentFeatureUsage: latestChurn.recentUsageCount ?? null,
    previousFeatureUsage: latestChurn.previousUsageCount ?? null,
    dataQuality: latestChurn.dataQuality || {},
    paymentIssues: {
      hasUnresolvedFailure:
        failedInvoices.length > 0 || subscription.status === 'past_due',
      unresolvedInvoiceCount: failedInvoices.length,
      latestInvoiceStatus: latestInvoice ? latestInvoice.status : 'none',
    },
  };

  return {
    user,
    subscription,
    churnRisk: latestChurn,
    customerContext,
  };
}

