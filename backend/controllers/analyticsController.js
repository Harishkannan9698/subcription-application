import {
  getChurnAnalytics,
  getCustomerAnalytics,
  getOverviewAnalytics,
  getRecentSubscriptionActivity,
  getRevenueAnalytics,
  getSubscriptionAnalytics,
} from '../services/analyticsService.js';
import { parseAnalyticsDateRange } from '../utils/analyticsHelpers.js';

function resolveRangeOrError(req, res) {
  const parsed = parseAnalyticsDateRange(req.query);
  if (parsed.error) {
    res.status(400).json({
      success: false,
      message: parsed.error,
      error: { code: 'INVALID_DATE_RANGE', statusCode: 400 },
    });
    return null;
  }
  return parsed;
}

export async function overview(req, res, next) {
  try {
    const parsed = resolveRangeOrError(req, res);
    if (!parsed) return;
    const data = await getOverviewAnalytics(parsed.range, parsed.previousRange);
    return res.status(200).json({
      success: true,
      message: 'Overview analytics retrieved.',
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function revenue(req, res, next) {
  try {
    const parsed = resolveRangeOrError(req, res);
    if (!parsed) return;
    const data = await getRevenueAnalytics(parsed.range, parsed.previousRange);
    return res.status(200).json({
      success: true,
      message: 'Revenue analytics retrieved.',
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function customers(req, res, next) {
  try {
    const parsed = resolveRangeOrError(req, res);
    if (!parsed) return;
    const data = await getCustomerAnalytics(parsed.range);
    return res.status(200).json({
      success: true,
      message: 'Customer analytics retrieved.',
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function subscriptions(req, res, next) {
  try {
    const parsed = resolveRangeOrError(req, res);
    if (!parsed) return;
    const data = await getSubscriptionAnalytics(parsed.range);
    return res.status(200).json({
      success: true,
      message: 'Subscription analytics retrieved.',
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function churn(req, res, next) {
  try {
    const parsed = resolveRangeOrError(req, res);
    if (!parsed) return;
    const data = await getChurnAnalytics(parsed.range);
    return res.status(200).json({
      success: true,
      message: 'Churn analytics retrieved.',
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function recentActivity(req, res, next) {
  try {
    const items = await getRecentSubscriptionActivity(req.query.limit);
    return res.status(200).json({
      success: true,
      message: 'Recent subscription activity retrieved.',
      data: { items },
    });
  } catch (error) {
    return next(error);
  }
}

