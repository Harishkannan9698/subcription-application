import { Activity } from '../models/Activity.js';
import {
  ACTIVITY_ACTIONS,
  sanitizeMetadata,
} from '../utils/activityConstants.js';

/**
 * Safely persists a standardized customer activity record.
 * Never throws into caller flows like login/checkout, and deduplicates by eventId.
 */
export async function recordActivity({
  userId,
  activityType,
  feature,
  action = null,
  description,
  metadata = {},
  eventId = undefined,
  timestamp = undefined,
}) {
  if (!userId || !activityType || !feature || !description) {
    return { recorded: false, duplicate: false };
  }

  try {
    const safeEventId =
      eventId && String(eventId).trim() ? String(eventId).trim().slice(0, 120) : undefined;

    const activity = await Activity.create({
      user: userId,
      activityType,
      feature,
      action,
      description: String(description).trim().slice(0, 240),
      metadata: sanitizeMetadata(metadata),
      ...(safeEventId ? { eventId: safeEventId } : {}),
      ...(timestamp ? { timestamp } : {}),
    });

    return { recorded: true, duplicate: false, activity };
  } catch (error) {
    if (error.code === 11000) {
      return { recorded: false, duplicate: true };
    }
    console.warn(`[ACTIVITY] Failed to record event (${action || activityType}): ${error.message}`);
    return { recorded: false, duplicate: false, error: error.message };
  }
}

/**
 * Convenience helper to log a predefined action from ACTIVITY_ACTIONS.
 */
export async function recordAction(userId, actionKey, metadata = {}, eventId = undefined) {
  const definition = ACTIVITY_ACTIONS[actionKey];
  if (!definition) {
    return { recorded: false, duplicate: false };
  }

  return recordActivity({
    userId,
    activityType: definition.activityType,
    feature: definition.feature,
    action: actionKey,
    description: definition.description,
    metadata,
    eventId,
  });
}

/**
 * Efficient MongoDB daily aggregation in UTC.
 * Uses $addToSet on $user so repeated events from the same user never count twice.
 */
export async function getDailyActivityAggregation(days = 7) {
  const safeDays = Math.min(Math.max(Number(days) || 7, 1), 90);
  const sinceDate = new Date();
  sinceDate.setUTCHours(0, 0, 0, 0);
  sinceDate.setUTCDate(sinceDate.getUTCDate() - (safeDays - 1));

  return Activity.aggregate([
    { $match: { timestamp: { $gte: sinceDate } } },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m-%d', date: '$timestamp', timezone: 'UTC' },
        },
        loginCount: {
          $sum: { $cond: [{ $eq: ['$activityType', 'login'] }, 1, 0] },
        },
        featureUsageCount: {
          $sum: {
            $cond: [
              { $in: ['$activityType', ['feature_used', 'page_view', 'subscription_action', 'invoice_action']] },
              1,
              0,
            ],
          },
        },
        uniqueUsers: { $addToSet: '$user' },
      },
    },
    {
      $project: {
        _id: 0,
        date: '$_id',
        loginCount: 1,
        featureUsageCount: 1,
        activeCustomerCount: { $size: '$uniqueUsers' },
      },
    },
    { $sort: { date: 1 } },
  ]);
}

