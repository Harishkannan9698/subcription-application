import { Activity } from '../models/Activity.js';
import { ChurnRisk } from '../models/ChurnRisk.js';
import { Invoice } from '../models/Invoice.js';
import { Subscription } from '../models/Subscription.js';
import { User } from '../models/User.js';
import {
  CHURN_RULES,
  CHURN_SCORE_MAX,
  CHURN_SCORE_MIN,
  classifyRiskLevel,
  DATA_QUALITY,
  ELIGIBLE_SUBSCRIPTION_STATUSES,
  FEATURE_USAGE_ACTIVITY_TYPES,
} from '../utils/churnConstants.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const BATCH_SIZE = 10;

/**
 * Pure deterministic churn risk evaluator (0–95).
 * Exposed for straightforward unit testing of all scoring rules and edge cases.
 */
export function evaluateChurnRules({
  lastLoginAt = null,
  previousUsageCount = 0,
  recentUsageCount = 0,
  totalInvoices = 0,
  unresolvedFailedInvoices = 0,
  subscriptionStatus = null,
  now = new Date(),
}) {
  const triggeredRules = [];

  // RULE 1: No login in the last 7 days (+30)
  let loginRisk;
  if (!lastLoginAt) {
    loginRisk = {
      points: 0,
      triggered: false,
      reason: 'No login timestamp recorded yet (insufficient login data).',
      dataStatus: DATA_QUALITY.MISSING,
    };
  } else {
    const loginDate = new Date(lastLoginAt);
    const msSinceLogin = now.getTime() - loginDate.getTime();
    if (msSinceLogin >= 7 * DAY_MS) {
      const daysAgo = Math.floor(msSinceLogin / DAY_MS);
      loginRisk = {
        points: CHURN_RULES.NO_LOGIN_7_DAYS.points,
        triggered: true,
        reason: `No successful login for ${daysAgo} days (>= 7 days threshold).`,
        dataStatus: DATA_QUALITY.AVAILABLE,
      };
      triggeredRules.push(CHURN_RULES.NO_LOGIN_7_DAYS.code);
    } else {
      loginRisk = {
        points: 0,
        triggered: false,
        reason: 'Customer logged in within the last 7 days.',
        dataStatus: DATA_QUALITY.AVAILABLE,
      };
    }
  }

  // RULE 2: Falling feature usage — recent 7d < 50% of previous 7d (+25)
  let usageRisk;
  if (previousUsageCount <= 0) {
    usageRisk = {
      points: 0,
      triggered: false,
      reason:
        recentUsageCount > 0
          ? 'Insufficient prior 7-day baseline to detect a usage drop.'
          : 'No feature usage history available for comparison.',
      dataStatus: DATA_QUALITY.INSUFFICIENT,
    };
  } else if (recentUsageCount < previousUsageCount * 0.5) {
    usageRisk = {
      points: CHURN_RULES.FALLING_USAGE.points,
      triggered: true,
      reason: `Feature usage dropped from ${previousUsageCount} to ${recentUsageCount} events (< 50% of previous 7 days).`,
      dataStatus: DATA_QUALITY.AVAILABLE,
    };
    triggeredRules.push(CHURN_RULES.FALLING_USAGE.code);
  } else {
    usageRisk = {
      points: 0,
      triggered: false,
      reason: `Feature usage steady (${recentUsageCount} vs ${previousUsageCount} events in prior 7 days).`,
      dataStatus: DATA_QUALITY.AVAILABLE,
    };
  }

  // RULE 3: Confirmed unresolved failed payment (+40, counted at most ONCE)
  let paymentRisk;
  const hasFailedPayment =
    unresolvedFailedInvoices > 0 || subscriptionStatus === 'past_due';

  if (hasFailedPayment) {
    paymentRisk = {
      points: CHURN_RULES.FAILED_PAYMENT.points,
      triggered: true,
      reason:
        unresolvedFailedInvoices > 0
          ? `${unresolvedFailedInvoices} unresolved failed/overdue invoice(s) recorded (capped at +40).`
          : 'Subscription status is past_due due to unresolved payment failure.',
      dataStatus: DATA_QUALITY.AVAILABLE,
    };
    triggeredRules.push(CHURN_RULES.FAILED_PAYMENT.code);
  } else if (totalInvoices === 0) {
    paymentRisk = {
      points: 0,
      triggered: false,
      reason: 'No finalized Stripe invoices recorded yet.',
      dataStatus: DATA_QUALITY.INSUFFICIENT,
    };
  } else {
    paymentRisk = {
      points: 0,
      triggered: false,
      reason: 'No unresolved failed payments recorded.',
      dataStatus: DATA_QUALITY.AVAILABLE,
    };
  }

  const rawScore = loginRisk.points + usageRisk.points + paymentRisk.points;
  const riskScore = Math.min(CHURN_SCORE_MAX, Math.max(CHURN_SCORE_MIN, rawScore));
  const riskLevel = classifyRiskLevel(riskScore);

  return {
    riskScore,
    riskLevel,
    triggeredRules,
    loginRisk,
    usageRisk,
    paymentRisk,
    previousUsageCount,
    recentUsageCount,
    unresolvedFailedInvoices,
    lastLoginAt: lastLoginAt ? new Date(lastLoginAt) : null,
    assessmentDate: now,
    dataQuality: {
      loginData: loginRisk.dataStatus,
      usageData: usageRisk.dataStatus,
      paymentData: paymentRisk.dataStatus,
    },
  };
}

/**
 * Calculates and persists a real churn risk assessment for one eligible customer.
 * Returns { eligible: false, reason } if the customer lacks an eligible subscription.
 */
export async function calculateCustomerChurnRisk(userId, now = new Date()) {
  const user = await User.findById(userId).select('name email role isActive lastLoginAt');
  if (!user || user.role !== 'customer') {
    return { eligible: false, reason: 'User is not a customer account.' };
  }

  const subscription = await Subscription.findOne({
    user: user._id,
    status: { $in: ELIGIBLE_SUBSCRIPTION_STATUSES },
  }).sort({ createdAt: -1 });

  if (!subscription) {
    return {
      eligible: false,
      reason:
        'Customer does not have an eligible subscription (trialing, active, or past_due).',
    };
  }

  const sevenDaysAgo = new Date(now.getTime() - 7 * DAY_MS);
  const fourteenDaysAgo = new Date(now.getTime() - 14 * DAY_MS);

  const [
    latestLoginActivity,
    recentUsageCount,
    previousUsageCount,
    totalInvoices,
    unresolvedFailedInvoices,
  ] = await Promise.all([
    Activity.findOne({ user: user._id, activityType: 'login' })
      .sort({ timestamp: -1 })
      .select('timestamp'),
    Activity.countDocuments({
      user: user._id,
      activityType: { $in: FEATURE_USAGE_ACTIVITY_TYPES },
      timestamp: { $gte: sevenDaysAgo, $lte: now },
    }),
    Activity.countDocuments({
      user: user._id,
      activityType: { $in: FEATURE_USAGE_ACTIVITY_TYPES },
      timestamp: { $gte: fourteenDaysAgo, $lt: sevenDaysAgo },
    }),
    Invoice.countDocuments({
      user: user._id,
      status: { $nin: ['draft', 'void'] },
    }),
    // Only count confirmed unresolved payment failures — never void, draft, or paid invoices.
    Invoice.countDocuments({
      user: user._id,
      status: { $in: ['open', 'uncollectible'] },
    }),
  ]);

  const effectiveLastLogin = latestLoginActivity?.timestamp || user.lastLoginAt || null;

  const evaluated = evaluateChurnRules({
    lastLoginAt: effectiveLastLogin,
    previousUsageCount,
    recentUsageCount,
    totalInvoices,
    unresolvedFailedInvoices,
    subscriptionStatus: subscription.status,
    now,
  });

  // Mark prior latest assessment as historical before inserting the new latest snapshot.
  await ChurnRisk.updateMany(
    { user: user._id, isLatest: true },
    { $set: { isLatest: false } }
  );

  const saved = await ChurnRisk.create({
    user: user._id,
    subscription: subscription._id,
    planId: subscription.planId,
    subscriptionStatus: subscription.status,
    ...evaluated,
    isLatest: true,
  });

  return {
    eligible: true,
    assessment: saved,
  };
}

/**
 * Calculates churn risk for all eligible customers in controlled batches.
 * Individual customer errors are captured without stopping the rest of the run.
 */
export async function calculateAllCustomerChurnRisks() {
  const startedAt = Date.now();
  const eligibleUserIds = await Subscription.distinct('user', {
    status: { $in: ELIGIBLE_SUBSCRIPTION_STATUSES },
  });

  const summary = {
    totalEligible: eligibleUserIds.length,
    processed: 0,
    succeeded: 0,
    skipped: 0,
    failed: 0,
    durationMs: 0,
    completedAt: null,
  };

  const now = new Date();

  for (let i = 0; i < eligibleUserIds.length; i += BATCH_SIZE) {
    const batch = eligibleUserIds.slice(i, i + BATCH_SIZE);

    const results = await Promise.allSettled(
      batch.map((userId) => calculateCustomerChurnRisk(userId, now))
    );

    for (const result of results) {
      summary.processed++;
      if (result.status === 'fulfilled') {
        if (result.value.eligible) {
          summary.succeeded++;
        } else {
          summary.skipped++;
        }
      } else {
        summary.failed++;
        console.error(
          `[CHURN JOB] Assessment failed for a customer: ${result.reason?.message || 'Unknown error'}`
        );
      }
    }
  }

  summary.durationMs = Date.now() - startedAt;
  summary.completedAt = new Date();
  return summary;
}

