import { Activity } from '../models/Activity.js';
import { ChurnRisk } from '../models/ChurnRisk.js';
import { Invoice } from '../models/Invoice.js';
import { Subscription } from '../models/Subscription.js';
import { User } from '../models/User.js';
import {
  calculateArr,
  calculateChurnRate,
  calculateMrrFromSubscriptions,
  calculateRevenueGrowth,
} from '../utils/analyticsHelpers.js';
import { FEATURE_USAGE_ACTIVITY_TYPES } from '../utils/churnConstants.js';

function round2(n) {
  return Number((Number(n) || 0).toFixed(2));
}

function getBucketFormat(range) {
  const days = (range.end.getTime() - range.start.getTime()) / (24 * 60 * 60 * 1000);
  return days > 95 ? '%Y-%m' : '%Y-%m-%d';
}

async function getPaidRevenueByCurrency(range) {
  const rows = await Invoice.aggregate([
    {
      $match: {
        status: 'paid',
        amountPaid: { $gt: 0 },
        $expr: {
          $and: [
            { $gte: [{ $ifNull: ['$paidAt', '$createdAt'] }, range.start] },
            { $lte: [{ $ifNull: ['$paidAt', '$createdAt'] }, range.end] },
          ],
        },
      },
    },
    {
      $group: {
        _id: '$currency',
        total: { $sum: '$amountPaid' },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  return rows.map((r) => ({
    currency: r._id || 'usd',
    total: round2(r.total),
    invoiceCount: r.count,
  }));
}

async function getChurnMetricsForPeriod(range) {
  const [activeAtStart, canceledInPeriod] = await Promise.all([
    // Subscriptions created before period start that had not already canceled before start.
    Subscription.countDocuments({
      createdAt: { $lt: range.start },
      status: { $nin: ['incomplete', 'incomplete_expired'] },
      $or: [{ canceledAt: null }, { canceledAt: { $gte: range.start } }],
    }),
    Subscription.countDocuments({
      canceledAt: { $gte: range.start, $lte: range.end },
    }),
  ]);

  return calculateChurnRate(canceledInPeriod, activeAtStart);
}

/**
 * GET /api/admin/analytics/overview
 */
export async function getOverviewAnalytics(range, previousRange) {
  const [
    activeSubsDocs,
    trialCount,
    totalCustomers,
    churnMetrics,
    currentRevByCurrency,
    previousRevByCurrency,
  ] = await Promise.all([
    Subscription.find({ status: 'active' }).select('planId billingInterval status'),
    Subscription.countDocuments({ status: 'trialing' }),
    User.countDocuments({ role: 'customer' }),
    getChurnMetricsForPeriod(range),
    getPaidRevenueByCurrency(range),
    getPaidRevenueByCurrency(previousRange),
  ]);

  const mrr = calculateMrrFromSubscriptions(activeSubsDocs);
  const arr = calculateArr(mrr);

  // Build currency-safe revenue growth array (never mixes currencies).
  const prevMap = new Map(previousRevByCurrency.map((row) => [row.currency, row.total]));
  const allCurrencies = new Set([
    ...currentRevByCurrency.map((r) => r.currency),
    ...previousRevByCurrency.map((r) => r.currency),
  ]);
  const currMap = new Map(currentRevByCurrency.map((row) => [row.currency, row.total]));

  const revenueGrowthByCurrency = Array.from(allCurrencies)
    .sort()
    .map((currency) => ({
      currency,
      ...calculateRevenueGrowth(currMap.get(currency) || 0, prevMap.get(currency) || 0),
    }));

  return {
    mrr,
    arr,
    currency: 'usd',
    totalCustomers,
    activeSubscriptions: activeSubsDocs.length,
    trialCustomers: trialCount,
    churnRate: churnMetrics,
    revenueGrowthByCurrency,
    period: { start: range.start, end: range.end },
    previousPeriod: { start: previousRange.start, end: previousRange.end },
    notes: {
      mrr: 'Normalized from active paid subscriptions only (yearly divided by 12; trials & canceled excluded).',
      arr: 'Calculated as normalized MRR × 12.',
      churnRate:
        '(Subscriptions canceled during period / Subscriptions active at period start) × 100.',
    },
  };
}

/**
 * GET /api/admin/analytics/revenue
 */
export async function getRevenueAnalytics(range, previousRange) {
  const bucketFmt = getBucketFormat(range);

  const [
    totalByCurrency,
    previousByCurrency,
    trendRows,
    byPlanRows,
    billingIntervalRows,
    successfulInvoices,
    failedPayments,
  ] = await Promise.all([
    getPaidRevenueByCurrency(range),
    getPaidRevenueByCurrency(previousRange),
    Invoice.aggregate([
      {
        $match: {
          status: 'paid',
          amountPaid: { $gt: 0 },
          $expr: {
            $and: [
              { $gte: [{ $ifNull: ['$paidAt', '$createdAt'] }, range.start] },
              { $lte: [{ $ifNull: ['$paidAt', '$createdAt'] }, range.end] },
            ],
          },
        },
      },
      {
        $group: {
          _id: {
            bucket: {
              $dateToString: {
                format: bucketFmt,
                date: { $ifNull: ['$paidAt', '$createdAt'] },
                timezone: 'UTC',
              },
            },
            currency: '$currency',
          },
          revenue: { $sum: '$amountPaid' },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.bucket': 1, '_id.currency': 1 } },
    ]),
    Invoice.aggregate([
      {
        $match: {
          status: 'paid',
          amountPaid: { $gt: 0 },
          $expr: {
            $and: [
              { $gte: [{ $ifNull: ['$paidAt', '$createdAt'] }, range.start] },
              { $lte: [{ $ifNull: ['$paidAt', '$createdAt'] }, range.end] },
            ],
          },
        },
      },
      {
        $lookup: {
          from: 'subscriptions',
          localField: 'subscription',
          foreignField: '_id',
          as: 'subDoc',
        },
      },
      {
        $unwind: { path: '$subDoc', preserveNullAndEmptyArrays: true },
      },
      {
        $group: {
          _id: {
            planId: { $ifNull: ['$subDoc.planId', 'unassigned'] },
            currency: '$currency',
          },
          revenue: { $sum: '$amountPaid' },
          count: { $sum: 1 },
        },
      },
      { $sort: { revenue: -1 } },
    ]),
    Subscription.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$billingInterval', count: { $sum: 1 } } },
    ]),
    Invoice.countDocuments({
      status: 'paid',
      amountPaid: { $gt: 0 },
      $expr: {
        $and: [
          { $gte: [{ $ifNull: ['$paidAt', '$createdAt'] }, range.start] },
          { $lte: [{ $ifNull: ['$paidAt', '$createdAt'] }, range.end] },
        ],
      },
    }),
    Invoice.countDocuments({
      status: { $in: ['open', 'uncollectible'] },
      createdAt: { $gte: range.start, $lte: range.end },
    }),
  ]);

  return {
    totalCollectedByCurrency: totalByCurrency,
    previousPeriodByCurrency: previousByCurrency,
    revenueTrend: trendRows.map((r) => ({
      period: r._id.bucket,
      currency: r._id.currency || 'usd',
      revenue: round2(r.revenue),
      invoiceCount: r.count,
    })),
    revenueByPlan: byPlanRows.map((r) => ({
      planId: r._id.planId,
      currency: r._id.currency || 'usd',
      revenue: round2(r.revenue),
      invoiceCount: r.count,
    })),
    billingIntervalDistribution: billingIntervalRows.map((r) => ({
      interval: r._id,
      count: r.count,
    })),
    successfulInvoiceCount: successfulInvoices,
    failedPaymentCount: failedPayments,
    bucketFormat: bucketFmt === '%Y-%m' ? 'month' : 'day',
  };
}

/**
 * GET /api/admin/analytics/customers
 */
export async function getCustomerAnalytics(range) {
  const bucketFmt = getBucketFormat(range);

  const [
    totalCustomers,
    newCustomers,
    activeCustomerIds,
    trialCustomerIds,
    activeSubUserIds,
    allSubUserIds,
    growthRows,
    planRows,
  ] = await Promise.all([
    User.countDocuments({ role: 'customer' }),
    User.countDocuments({
      role: 'customer',
      createdAt: { $gte: range.start, $lte: range.end },
    }),
    Activity.distinct('user', {
      activityType: { $in: [...FEATURE_USAGE_ACTIVITY_TYPES, 'login'] },
      timestamp: { $gte: range.start, $lte: range.end },
    }),
    Subscription.distinct('user', { status: 'trialing' }),
    Subscription.distinct('user', { status: 'active' }),
    Subscription.distinct('user', {
      status: { $in: ['trialing', 'active', 'past_due'] },
    }),
    User.aggregate([
      {
        $match: {
          role: 'customer',
          createdAt: { $gte: range.start, $lte: range.end },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: bucketFmt,
              date: '$createdAt',
              timezone: 'UTC',
            },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, period: '$_id', count: 1 } },
    ]),
    Subscription.aggregate([
      { $match: { status: { $in: ['trialing', 'active', 'past_due'] } } },
      { $group: { _id: '$planId', uniqueUsers: { $addToSet: '$user' } } },
      {
        $project: {
          _id: 0,
          planId: '$_id',
          count: { $size: '$uniqueUsers' },
        },
      },
      { $sort: { count: -1 } },
    ]),
  ]);

  return {
    totalCustomers,
    newCustomers,
    activeCustomers: activeCustomerIds.length,
    trialCustomers: trialCustomerIds.length,
    customersWithActiveSubscription: activeSubUserIds.length,
    customersWithoutSubscription: Math.max(0, totalCustomers - allSubUserIds.length),
    customerGrowth: growthRows,
    planDistribution: planRows,
    bucketFormat: bucketFmt === '%Y-%m' ? 'month' : 'day',
  };
}

/**
 * GET /api/admin/analytics/subscriptions
 */
export async function getSubscriptionAnalytics(range) {
  const bucketFmt = getBucketFormat(range);

  const [
    statusRows,
    planRows,
    intervalRows,
    newSubRows,
    canceledSubRows,
  ] = await Promise.all([
    Subscription.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $project: { _id: 0, status: '$_id', count: 1 } },
      { $sort: { count: -1 } },
    ]),
    Subscription.aggregate([
      { $match: { status: { $in: ['trialing', 'active', 'past_due'] } } },
      { $group: { _id: '$planId', count: { $sum: 1 } } },
      { $project: { _id: 0, planId: '$_id', count: 1 } },
      { $sort: { count: -1 } },
    ]),
    Subscription.aggregate([
      { $match: { status: { $in: ['trialing', 'active', 'past_due'] } } },
      { $group: { _id: '$billingInterval', count: { $sum: 1 } } },
      { $project: { _id: 0, interval: '$_id', count: 1 } },
    ]),
    Subscription.aggregate([
      { $match: { createdAt: { $gte: range.start, $lte: range.end } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: bucketFmt,
              date: '$createdAt',
              timezone: 'UTC',
            },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, period: '$_id', count: 1 } },
    ]),
    Subscription.aggregate([
      { $match: { canceledAt: { $gte: range.start, $lte: range.end } } },
      {
        $group: {
          _id: {
            $dateToString: {
              format: bucketFmt,
              date: '$canceledAt',
              timezone: 'UTC',
            },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, period: '$_id', count: 1 } },
    ]),
  ]);

  const statusMap = statusRows.reduce((acc, row) => {
    acc[row.status] = row.count;
    return acc;
  }, {});

  return {
    statusSummary: {
      active: statusMap.active || 0,
      trialing: statusMap.trialing || 0,
      pastDue: statusMap.past_due || 0,
      canceled: statusMap.canceled || 0,
    },
    statusDistribution: statusRows,
    planDistribution: planRows,
    billingIntervalDistribution: intervalRows,
    newSubscriptionTrend: newSubRows,
    cancellationTrend: canceledSubRows,
    bucketFormat: bucketFmt === '%Y-%m' ? 'month' : 'day',
  };
}

/**
 * GET /api/admin/analytics/churn
 * Uses existing ChurnRisk records exclusively — never invents a new scoring formula.
 */
export async function getChurnAnalytics(range) {
  const [distRows, avgRow, highRiskTrend, recentChanges] = await Promise.all([
    ChurnRisk.aggregate([
      { $match: { isLatest: true } },
      { $group: { _id: '$riskLevel', count: { $sum: 1 } } },
    ]),
    ChurnRisk.aggregate([
      { $match: { isLatest: true } },
      { $group: { _id: null, avgScore: { $avg: '$riskScore' } } },
    ]),
    ChurnRisk.aggregate([
      {
        $match: {
          riskLevel: 'HIGH',
          assessmentDate: { $gte: range.start, $lte: range.end },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$assessmentDate',
              timezone: 'UTC',
            },
          },
          uniqueUsers: { $addToSet: '$user' },
        },
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          period: '$_id',
          count: { $size: '$uniqueUsers' },
        },
      },
    ]),
    // Compare latest 2 assessments per user to surface real risk score increases.
    ChurnRisk.aggregate([
      { $sort: { user: 1, assessmentDate: -1 } },
      {
        $group: {
          _id: '$user',
          assessments: {
            $push: {
              riskScore: '$riskScore',
              riskLevel: '$riskLevel',
              assessmentDate: '$assessmentDate',
              planId: '$planId',
            },
          },
        },
      },
      { $match: { 'assessments.1': { $exists: true } } },
      {
        $project: {
          latest: { $arrayElemAt: ['$assessments', 0] },
          previous: { $arrayElemAt: ['$assessments', 1] },
        },
      },
      {
        $project: {
          delta: { $subtract: ['$latest.riskScore', '$previous.riskScore'] },
          latest: 1,
          previous: 1,
        },
      },
      { $match: { delta: { $gt: 0 } } },
      { $sort: { delta: -1 } },
      { $limit: 8 },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'userDoc',
        },
      },
      { $unwind: { path: '$userDoc', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          userId: { $toString: '$_id' },
          customerName: '$userDoc.name',
          customerEmail: '$userDoc.email',
          planId: '$latest.planId',
          previousScore: '$previous.riskScore',
          currentScore: '$latest.riskScore',
          riskLevel: '$latest.riskLevel',
          delta: 1,
          assessmentDate: '$latest.assessmentDate',
        },
      },
    ]),
  ]);

  const counts = distRows.reduce((acc, r) => {
    acc[r._id] = r.count;
    return acc;
  }, {});

  return {
    riskDistribution: {
      LOW: counts.LOW || 0,
      MEDIUM: counts.MEDIUM || 0,
      HIGH: counts.HIGH || 0,
    },
    averageRiskScore: avgRow[0] ? round2(avgRow[0].avgScore) : 0,
    highRiskTrend,
    recentRiskIncreases: recentChanges,
  };
}

/**
 * GET /api/admin/analytics/recent-activity
 */
export async function getRecentSubscriptionActivity(limit = 12) {
  const safeLimit = Math.min(Math.max(Number(limit) || 12, 1), 50);

  const subscriptions = await Subscription.find()
    .populate('user', 'name email')
    .sort({ updatedAt: -1 })
    .limit(safeLimit);

  return subscriptions.map((sub) => ({
    id: sub._id.toString(),
    customerName: sub.user?.name || '—',
    customerEmail: sub.user?.email || '—',
    planId: sub.planId,
    billingInterval: sub.billingInterval,
    status: sub.status,
    date: sub.updatedAt || sub.createdAt,
  }));
}

