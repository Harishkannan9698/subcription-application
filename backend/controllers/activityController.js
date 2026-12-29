import mongoose from 'mongoose';
import { Activity } from '../models/Activity.js';
import { User } from '../models/User.js';
import {
  getDailyActivityAggregation,
  recordActivity,
} from '../services/activityService.js';
import {
  ACTIVITY_ACTIONS,
  ACTIVITY_FEATURES,
  ACTIVITY_TYPES,
} from '../utils/activityConstants.js';

const MAX_PAGE_LIMIT = 50;
const DAY_MS = 24 * 60 * 60 * 1000;

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parsePagination(query) {
  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);
  const page = Number.isNaN(rawPage) || rawPage < 1 ? 1 : rawPage;
  const limit =
    Number.isNaN(rawLimit) || rawLimit < 1
      ? 10
      : Math.min(rawLimit, MAX_PAGE_LIMIT);
  return { page, limit, skip: (page - 1) * limit };
}

function parseDateRange(from, to) {
  const timestamp = {};
  if (from) {
    const start = new Date(from);
    if (Number.isNaN(start.getTime())) {
      return { error: 'Invalid "from" date filter. Use YYYY-MM-DD format.' };
    }
    timestamp.$gte = start;
  }
  if (to) {
    const end = new Date(to);
    if (Number.isNaN(end.getTime())) {
      return { error: 'Invalid "to" date filter. Use YYYY-MM-DD format.' };
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(to))) {
      end.setUTCHours(23, 59, 59, 999);
    }
    timestamp.$lte = end;
  }
  if (timestamp.$gte && timestamp.$lte && timestamp.$gte > timestamp.$lte) {
    return { error: '"from" date cannot be later than "to" date.' };
  }
  return {
    filter: Object.keys(timestamp).length > 0 ? timestamp : null,
    error: null,
  };
}

async function computeUserSummary(userId) {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const now = Date.now();
  const sevenDaysAgo = new Date(now - 7 * DAY_MS);
  const fourteenDaysAgo = new Date(now - 14 * DAY_MS);

  const [
    totalActivities,
    totalLogins,
    lastLoginDoc,
    last7DaysCount,
    previous7DaysCount,
    featureBreakdown,
  ] = await Promise.all([
    Activity.countDocuments({ user: userObjectId }),
    Activity.countDocuments({ user: userObjectId, activityType: 'login' }),
    Activity.findOne({ user: userObjectId, activityType: 'login' })
      .sort({ timestamp: -1 })
      .select('timestamp'),
    Activity.countDocuments({
      user: userObjectId,
      timestamp: { $gte: sevenDaysAgo },
    }),
    Activity.countDocuments({
      user: userObjectId,
      timestamp: { $gte: fourteenDaysAgo, $lt: sevenDaysAgo },
    }),
    Activity.aggregate([
      { $match: { user: userObjectId } },
      { $group: { _id: '$feature', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $project: { _id: 0, feature: '$_id', count: 1 } },
    ]),
  ]);

  return {
    totalActivities,
    totalLogins,
    lastLogin: lastLoginDoc?.timestamp || null,
    last7DaysCount,
    previous7DaysCount,
    featureBreakdown,
  };
}

/**
 * POST /api/activity/track
 * Records a standardized activity event for the authenticated customer (req.user.id).
 */
export async function trackActivity(req, res, next) {
  try {
    const { action, activityType, feature, description, metadata, eventId } = req.body;

    let resolvedType = activityType;
    let resolvedFeature = feature;
    let resolvedDescription = description;
    let resolvedAction = null;

    if (action) {
      const actionDef = ACTIVITY_ACTIONS[action];
      if (!actionDef) {
        return res.status(400).json({
          success: false,
          message: `Invalid activity action "${action}".`,
          error: { code: 'INVALID_ACTIVITY_ACTION', statusCode: 400 },
        });
      }
      resolvedAction = action;
      resolvedType = actionDef.activityType;
      resolvedFeature = actionDef.feature;
      resolvedDescription = actionDef.description;
    } else {
      if (!ACTIVITY_TYPES.includes(resolvedType)) {
        return res.status(400).json({
          success: false,
          message: `Invalid activityType. Allowed: ${ACTIVITY_TYPES.join(', ')}.`,
          error: { code: 'INVALID_ACTIVITY_TYPE', statusCode: 400 },
        });
      }
      if (!ACTIVITY_FEATURES.includes(resolvedFeature)) {
        return res.status(400).json({
          success: false,
          message: `Invalid feature. Allowed: ${ACTIVITY_FEATURES.join(', ')}.`,
          error: { code: 'INVALID_ACTIVITY_FEATURE', statusCode: 400 },
        });
      }
      resolvedDescription = resolvedDescription || `${resolvedType} on ${resolvedFeature}`;
    }

    const result = await recordActivity({
      userId: req.user.id,
      activityType: resolvedType,
      feature: resolvedFeature,
      action: resolvedAction,
      description: resolvedDescription,
      metadata,
      eventId,
    });

    if (result.duplicate) {
      return res.status(200).json({
        success: true,
        message: 'Duplicate activity event ignored.',
        data: { recorded: false, duplicate: true },
      });
    }

    if (!result.recorded) {
      return res.status(500).json({
        success: false,
        message: 'Could not record activity event.',
        error: { code: 'ACTIVITY_RECORD_FAILED', statusCode: 500 },
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Activity recorded.',
      data: {
        recorded: true,
        duplicate: false,
        activity: result.activity.toSafeObject(),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/activity/my-activity
 * Paginated activity history belonging strictly to the authenticated customer.
 */
export async function getMyActivity(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { activityType, feature, from, to } = req.query;

    const filter = { user: new mongoose.Types.ObjectId(req.user.id) };

    if (activityType && activityType !== 'all') {
      if (!ACTIVITY_TYPES.includes(activityType)) {
        return res.status(400).json({
          success: false,
          message: `Invalid activityType filter. Allowed: ${ACTIVITY_TYPES.join(', ')}.`,
          error: { code: 'INVALID_ACTIVITY_TYPE', statusCode: 400 },
        });
      }
      filter.activityType = activityType;
    }

    if (feature && feature !== 'all') {
      if (!ACTIVITY_FEATURES.includes(feature)) {
        return res.status(400).json({
          success: false,
          message: `Invalid feature filter. Allowed: ${ACTIVITY_FEATURES.join(', ')}.`,
          error: { code: 'INVALID_ACTIVITY_FEATURE', statusCode: 400 },
        });
      }
      filter.feature = feature;
    }

    const dateResult = parseDateRange(from, to);
    if (dateResult.error) {
      return res.status(400).json({
        success: false,
        message: dateResult.error,
        error: { code: 'INVALID_DATE_FILTER', statusCode: 400 },
      });
    }
    if (dateResult.filter) {
      filter.timestamp = dateResult.filter;
    }

    const [items, totalItems] = await Promise.all([
      Activity.find(filter)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit),
      Activity.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Activity history retrieved.',
      data: {
        activities: items.map((doc) => doc.toSafeObject()),
        pagination: {
          page,
          limit,
          totalItems,
          totalPages: Math.max(1, Math.ceil(totalItems / limit)),
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/activity/my-summary
 * Returns engagement summary for the authenticated customer.
 */
export async function getMyActivitySummary(req, res, next) {
  try {
    const summary = await computeUserSummary(req.user.id);
    return res.status(200).json({
      success: true,
      message: 'Activity summary retrieved.',
      data: summary,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/admin/activity
 * Admin-only paginated customer activity feed with email search and filters.
 */
export async function getAdminActivity(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const { search, activityType, feature, from, to } = req.query;

    const filter = {};

    if (activityType && activityType !== 'all') {
      if (!ACTIVITY_TYPES.includes(activityType)) {
        return res.status(400).json({
          success: false,
          message: `Invalid activityType filter. Allowed: ${ACTIVITY_TYPES.join(', ')}.`,
          error: { code: 'INVALID_ACTIVITY_TYPE', statusCode: 400 },
        });
      }
      filter.activityType = activityType;
    }

    if (feature && feature !== 'all') {
      if (!ACTIVITY_FEATURES.includes(feature)) {
        return res.status(400).json({
          success: false,
          message: `Invalid feature filter. Allowed: ${ACTIVITY_FEATURES.join(', ')}.`,
          error: { code: 'INVALID_ACTIVITY_FEATURE', statusCode: 400 },
        });
      }
      filter.feature = feature;
    }

    const dateResult = parseDateRange(from, to);
    if (dateResult.error) {
      return res.status(400).json({
        success: false,
        message: dateResult.error,
        error: { code: 'INVALID_DATE_FILTER', statusCode: 400 },
      });
    }
    if (dateResult.filter) {
      filter.timestamp = dateResult.filter;
    }

    if (search && String(search).trim()) {
      const safeRegex = new RegExp(escapeRegex(String(search).trim()), 'i');
      const users = await User.find({
        $or: [{ email: safeRegex }, { name: safeRegex }],
      }).select('_id');
      const userIds = users.map((u) => u._id);

      if (userIds.length === 0) {
        return res.status(200).json({
          success: true,
          message: 'No matching customer activity found.',
          data: {
            activities: [],
            pagination: { page, limit, totalItems: 0, totalPages: 1 },
          },
        });
      }

      filter.user = { $in: userIds };
    }

    const [items, totalItems] = await Promise.all([
      Activity.find(filter)
        .populate('user', 'name email role')
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit),
      Activity.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Admin activity log retrieved.',
      data: {
        activities: items.map((doc) => doc.toSafeObject()),
        pagination: {
          page,
          limit,
          totalItems,
          totalPages: Math.max(1, Math.ceil(totalItems / limit)),
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/admin/activity/summary
 * Aggregated engagement metrics across all customers + daily UTC breakdown.
 */
export async function getAdminActivitySummary(_req, res, next) {
  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * DAY_MS);

    const [
      totalTrackedActivities,
      totalCustomers,
      activeCustomerIds,
      loggedInLast7DaysIds,
      usersWithActivityIds,
      mostUsedFeatures,
      recentActivityDocs,
      dailyStats,
    ] = await Promise.all([
      Activity.countDocuments(),
      User.countDocuments({ role: 'customer' }),
      Activity.distinct('user', { timestamp: { $gte: sevenDaysAgo } }),
      Activity.distinct('user', {
        activityType: 'login',
        timestamp: { $gte: sevenDaysAgo },
      }),
      Activity.distinct('user'),
      Activity.aggregate([
        { $group: { _id: '$feature', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 },
        { $project: { _id: 0, feature: '$_id', count: 1 } },
      ]),
      Activity.find()
        .populate('user', 'name email')
        .sort({ timestamp: -1 })
        .limit(8),
      getDailyActivityAggregation(7),
    ]);

    const activeCustomersLast7Days = activeCustomerIds.length;
    const noLoginLast7Days = Math.max(0, totalCustomers - loggedInLast7DaysIds.length);
    const insufficientDataCustomers = Math.max(
      0,
      totalCustomers - usersWithActivityIds.length
    );

    return res.status(200).json({
      success: true,
      message: 'Admin activity summary retrieved.',
      data: {
        totalTrackedActivities,
        totalCustomers,
        activeCustomersLast7Days,
        customersNoLoginLast7Days: noLoginLast7Days,
        insufficientDataCustomers,
        mostUsedFeatures,
        dailyStats,
        recentActivity: recentActivityDocs.map((doc) => doc.toSafeObject()),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/admin/activity/:userId
 * Returns customer-specific activity history and engagement summary.
 */
export async function getAdminUserActivity(req, res, next) {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID.',
        error: { code: 'INVALID_USER_ID', statusCode: 400 },
      });
    }

    const user = await User.findById(userId).select('name email role isActive lastLoginAt');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found.',
        error: { code: 'USER_NOT_FOUND', statusCode: 404 },
      });
    }

    const { page, limit, skip } = parsePagination(req.query);

    const [items, totalItems, summary] = await Promise.all([
      Activity.find({ user: user._id })
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit),
      Activity.countDocuments({ user: user._id }),
      computeUserSummary(user._id.toString()),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Customer activity retrieved.',
      data: {
        customer: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          isActive: user.isActive,
          lastLoginAt: user.lastLoginAt,
        },
        summary,
        activities: items.map((doc) => doc.toSafeObject()),
        pagination: {
          page,
          limit,
          totalItems,
          totalPages: Math.max(1, Math.ceil(totalItems / limit)),
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

