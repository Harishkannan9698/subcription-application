import { PLANS, VALID_BILLING_INTERVALS } from '../config/plans.js';
import { Activity } from '../models/Activity.js';
import { ChurnRisk } from '../models/ChurnRisk.js';
import { INVOICE_STATUSES, Invoice } from '../models/Invoice.js';
import { Subscription } from '../models/Subscription.js';
import { User } from '../models/User.js';
import { ACTIVITY_TYPES } from '../utils/activityConstants.js';
import { RISK_LEVELS } from '../utils/churnConstants.js';
import { MAX_EXPORT_ROWS } from '../utils/csvGenerator.js';

const MAX_PAGE_LIMIT = 50;
const VALID_PLAN_IDS = PLANS.map((p) => p.id);
const VALID_SUB_STATUSES = [
  'trialing',
  'active',
  'past_due',
  'canceled',
  'incomplete',
  'incomplete_expired',
  'unpaid',
  'paused',
];

function createLimitError(count) {
  const err = new Error(
    `Export exceeds maximum limit of ${MAX_EXPORT_ROWS} rows (matched ${count}). Narrow your filters and try again.`
  );
  err.statusCode = 413;
  err.code = 'EXPORT_LIMIT_EXCEEDED';
  return err;
}

export function parseReportFilters(query = {}) {
  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);
  const page = Number.isNaN(rawPage) || rawPage < 1 ? 1 : rawPage;
  const limit =
    Number.isNaN(rawLimit) || rawLimit < 1
      ? 10
      : Math.min(rawLimit, MAX_PAGE_LIMIT);
  const sortOrder = query.sortOrder === 'asc' ? 1 : -1;

  const dateFilter = {};
  if (query.from) {
    const start = new Date(query.from);
    if (Number.isNaN(start.getTime())) {
      return { error: 'Invalid "from" date. Use YYYY-MM-DD.' };
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(query.from))) {
      start.setUTCHours(0, 0, 0, 0);
    }
    dateFilter.$gte = start;
  }
  if (query.to) {
    const end = new Date(query.to);
    if (Number.isNaN(end.getTime())) {
      return { error: 'Invalid "to" date. Use YYYY-MM-DD.' };
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(query.to))) {
      end.setUTCHours(23, 59, 59, 999);
    }
    dateFilter.$lte = end;
  }
  if (dateFilter.$gte && dateFilter.$lte && dateFilter.$gte > dateFilter.$lte) {
    return { error: '"from" date cannot be later than "to" date.' };
  }

  const planId = query.planId && query.planId !== 'all' ? String(query.planId).toLowerCase() : null;
  if (planId && !VALID_PLAN_IDS.includes(planId)) {
    return { error: `Invalid planId. Allowed: ${VALID_PLAN_IDS.join(', ')}.` };
  }

  const billingInterval =
    query.billingInterval && query.billingInterval !== 'all'
      ? String(query.billingInterval).toLowerCase()
      : null;
  if (billingInterval && !VALID_BILLING_INTERVALS.includes(billingInterval)) {
    return { error: `Invalid billingInterval. Allowed: ${VALID_BILLING_INTERVALS.join(', ')}.` };
  }

  const subscriptionStatus =
    query.subscriptionStatus && query.subscriptionStatus !== 'all'
      ? String(query.subscriptionStatus).toLowerCase()
      : null;
  if (subscriptionStatus && !VALID_SUB_STATUSES.includes(subscriptionStatus)) {
    return { error: `Invalid subscriptionStatus. Allowed: ${VALID_SUB_STATUSES.join(', ')}.` };
  }

  const invoiceStatus =
    query.invoiceStatus && query.invoiceStatus !== 'all'
      ? String(query.invoiceStatus).toLowerCase()
      : null;
  if (invoiceStatus && !INVOICE_STATUSES.includes(invoiceStatus)) {
    return { error: `Invalid invoiceStatus. Allowed: ${INVOICE_STATUSES.join(', ')}.` };
  }

  const riskLevel =
    query.riskLevel && query.riskLevel !== 'all'
      ? String(query.riskLevel).toUpperCase()
      : null;
  if (riskLevel && !Object.values(RISK_LEVELS).includes(riskLevel)) {
    return { error: 'Invalid riskLevel. Allowed: LOW, MEDIUM, HIGH.' };
  }

  const activityType =
    query.activityType && query.activityType !== 'all'
      ? String(query.activityType)
      : null;
  if (activityType && !ACTIVITY_TYPES.includes(activityType)) {
    return { error: `Invalid activityType. Allowed: ${ACTIVITY_TYPES.join(', ')}.` };
  }

  return {
    page,
    limit,
    skip: (page - 1) * limit,
    sortOrder,
    dateRange: Object.keys(dateFilter).length > 0 ? dateFilter : null,
    planId,
    billingInterval,
    subscriptionStatus,
    invoiceStatus,
    riskLevel,
    activityType,
    error: null,
  };
}

// ---------- Column Definitions (Shared by Preview & CSV Export) ----------
export const CUSTOMER_COLUMNS = [
  { key: 'name', header: 'Customer Name' },
  { key: 'email', header: 'Email' },
  { key: 'registrationDate', header: 'Registration Date' },
  { key: 'accountStatus', header: 'Account Status' },
  { key: 'plan', header: 'Current Subscription Plan' },
  { key: 'subscriptionStatus', header: 'Subscription Status' },
  { key: 'billingInterval', header: 'Billing Interval' },
  { key: 'trialStatus', header: 'Trial Status' },
  { key: 'lastLoginAt', header: 'Last Login Date' },
];

export const SUBSCRIPTION_COLUMNS = [
  { key: 'subscriptionId', header: 'Subscription ID' },
  { key: 'customerName', header: 'Customer Name' },
  { key: 'customerEmail', header: 'Customer Email' },
  { key: 'plan', header: 'Plan Name' },
  { key: 'billingInterval', header: 'Billing Interval' },
  { key: 'status', header: 'Subscription Status' },
  { key: 'startDate', header: 'Start Date' },
  { key: 'trialEnd', header: 'Trial End Date' },
  { key: 'currentPeriodEnd', header: 'Current Period End' },
  { key: 'canceledAt', header: 'Cancellation Date' },
];

export const REVENUE_COLUMNS = [
  { key: 'invoiceNumber', header: 'Invoice Number' },
  { key: 'customerName', header: 'Customer Name' },
  { key: 'customerEmail', header: 'Customer Email' },
  { key: 'plan', header: 'Subscription Plan' },
  { key: 'amount', header: 'Invoice Amount' },
  { key: 'currency', header: 'Currency' },
  { key: 'status', header: 'Invoice Status' },
  { key: 'invoiceDate', header: 'Invoice Date' },
  { key: 'paidAt', header: 'Paid Date' },
  { key: 'billingInterval', header: 'Billing Interval' },
];

export const CHURN_COLUMNS = [
  { key: 'customerName', header: 'Customer Name' },
  { key: 'customerEmail', header: 'Customer Email' },
  { key: 'riskScore', header: 'Churn Risk Score' },
  { key: 'riskLevel', header: 'Risk Category' },
  { key: 'lastLoginAt', header: 'Last Login' },
  { key: 'recentUsageCount', header: 'Recent Feature Usage' },
  { key: 'failedPaymentIndicator', header: 'Failed Payment Indicator' },
  { key: 'assessmentDate', header: 'Last Assessment Date' },
];

export const ACTIVITY_COLUMNS = [
  { key: 'customerName', header: 'Customer Name' },
  { key: 'customerEmail', header: 'Customer Email' },
  { key: 'activityType', header: 'Activity Type' },
  { key: 'feature', header: 'Feature' },
  { key: 'description', header: 'Description' },
  { key: 'timestamp', header: 'Timestamp' },
];

// ---------- Helpers ----------
function buildCustomerPipeline(filters) {
  const matchUser = { role: 'customer' };
  if (filters.dateRange) {
    matchUser.createdAt = filters.dateRange;
  }

  const pipeline = [
    { $match: matchUser },
    {
      $lookup: {
        from: 'subscriptions',
        let: { uid: '$_id' },
        pipeline: [
          { $match: { $expr: { $eq: ['$user', '$$uid'] } } },
          { $sort: { createdAt: -1 } },
          { $limit: 1 },
        ],
        as: 'latestSub',
      },
    },
    { $unwind: { path: '$latestSub', preserveNullAndEmptyArrays: true } },
  ];

  const subMatch = {};
  if (filters.planId) subMatch['latestSub.planId'] = filters.planId;
  if (filters.billingInterval) subMatch['latestSub.billingInterval'] = filters.billingInterval;
  if (filters.subscriptionStatus) subMatch['latestSub.status'] = filters.subscriptionStatus;
  if (Object.keys(subMatch).length > 0) {
    pipeline.push({ $match: subMatch });
  }

  pipeline.push(
    { $sort: { createdAt: filters.sortOrder } },
    {
      $project: {
        _id: 0,
        name: '$name',
        email: '$email',
        registrationDate: '$createdAt',
        accountStatus: { $cond: ['$isActive', 'active', 'inactive'] },
        plan: { $ifNull: ['$latestSub.planId', 'none'] },
        subscriptionStatus: { $ifNull: ['$latestSub.status', 'none'] },
        billingInterval: { $ifNull: ['$latestSub.billingInterval', '—'] },
        trialStatus: {
          $cond: [
            { $eq: ['$latestSub.status', 'trialing'] },
            'trialing',
            'not_trialing',
          ],
        },
        lastLoginAt: '$lastLoginAt',
      },
    }
  );

  return pipeline;
}

function mapSubscriptionDoc(doc) {
  return {
    subscriptionId: doc.stripeSubscriptionId,
    customerName: doc.user?.name || '—',
    customerEmail: doc.user?.email || '—',
    plan: doc.planId,
    billingInterval: doc.billingInterval,
    status: doc.status,
    startDate: doc.createdAt,
    trialEnd: doc.trialEnd || null,
    currentPeriodEnd: doc.currentPeriodEnd || null,
    canceledAt: doc.canceledAt || null,
  };
}

function mapInvoiceDoc(doc) {
  return {
    invoiceNumber: doc.invoiceNumber || doc.stripeInvoiceId,
    customerName: doc.user?.name || '—',
    customerEmail: doc.user?.email || '—',
    plan: doc.subscription?.planId || '—',
    amount: doc.status === 'paid' ? doc.amountPaid : doc.amountDue,
    currency: (doc.currency || 'usd').toUpperCase(),
    status: doc.status,
    invoiceDate: doc.createdAt,
    paidAt: doc.paidAt || null,
    billingInterval: doc.subscription?.billingInterval || '—',
  };
}

function mapChurnDoc(doc) {
  return {
    customerName: doc.user?.name || '—',
    customerEmail: doc.user?.email || '—',
    riskScore: doc.riskScore,
    riskLevel: doc.riskLevel,
    lastLoginAt: doc.lastLoginAt || null,
    recentUsageCount: doc.recentUsageCount ?? 0,
    failedPaymentIndicator: doc.paymentRisk?.triggered ? 'Yes' : 'No',
    assessmentDate: doc.assessmentDate,
  };
}

function mapActivityDoc(doc) {
  return {
    customerName: doc.user?.name || '—',
    customerEmail: doc.user?.email || '—',
    activityType: doc.activityType,
    feature: doc.feature,
    description: doc.description,
    timestamp: doc.timestamp,
  };
}

function buildSubscriptionQuery(filters) {
  const query = {};
  if (filters.dateRange) query.createdAt = filters.dateRange;
  if (filters.planId) query.planId = filters.planId;
  if (filters.billingInterval) query.billingInterval = filters.billingInterval;
  if (filters.subscriptionStatus) query.status = filters.subscriptionStatus;
  return query;
}

function buildInvoiceQuery(filters) {
  const query = {};
  if (filters.dateRange) query.createdAt = filters.dateRange;
  if (filters.invoiceStatus) query.status = filters.invoiceStatus;
  return query;
}

function buildChurnQuery(filters) {
  const query = { isLatest: true };
  if (filters.dateRange) query.assessmentDate = filters.dateRange;
  if (filters.planId) query.planId = filters.planId;
  if (filters.riskLevel) query.riskLevel = filters.riskLevel;
  return query;
}

function buildActivityQuery(filters) {
  const query = {};
  if (filters.dateRange) query.timestamp = filters.dateRange;
  if (filters.activityType) query.activityType = filters.activityType;
  return query;
}

// ---------- Report Preview Builders ----------
export async function getCustomerReport(filters) {
  const basePipeline = buildCustomerPipeline(filters);
  const [result] = await User.aggregate([
    ...basePipeline,
    {
      $facet: {
        rows: [{ $skip: filters.skip }, { $limit: filters.limit }],
        total: [{ $count: 'count' }],
      },
    },
  ]);

  const totalItems = result?.total?.[0]?.count || 0;
  return {
    rows: result?.rows || [],
    columns: CUSTOMER_COLUMNS,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / filters.limit)),
    },
  };
}

export async function getSubscriptionReport(filters) {
  const query = buildSubscriptionQuery(filters);
  const [docs, totalItems] = await Promise.all([
    Subscription.find(query)
      .select('stripeSubscriptionId user planId billingInterval status createdAt trialEnd currentPeriodEnd canceledAt')
      .populate('user', 'name email')
      .sort({ createdAt: filters.sortOrder })
      .skip(filters.skip)
      .limit(filters.limit),
    Subscription.countDocuments(query),
  ]);

  return {
    rows: docs.map(mapSubscriptionDoc),
    columns: SUBSCRIPTION_COLUMNS,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / filters.limit)),
    },
  };
}

export async function getRevenueReport(filters) {
  const query = buildInvoiceQuery(filters);
  const [docs, totalItems] = await Promise.all([
    Invoice.find(query)
      .select('invoiceNumber stripeInvoiceId user subscription amountPaid amountDue currency status createdAt paidAt')
      .populate('user', 'name email')
      .populate('subscription', 'planId billingInterval')
      .sort({ createdAt: filters.sortOrder })
      .skip(filters.skip)
      .limit(filters.limit),
    Invoice.countDocuments(query),
  ]);

  return {
    rows: docs.map(mapInvoiceDoc),
    columns: REVENUE_COLUMNS,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / filters.limit)),
    },
  };
}

export async function getChurnReport(filters) {
  const query = buildChurnQuery(filters);
  const [docs, totalItems] = await Promise.all([
    ChurnRisk.find(query)
      .select('user riskScore riskLevel lastLoginAt recentUsageCount paymentRisk assessmentDate')
      .populate('user', 'name email')
      .sort({ riskScore: filters.sortOrder, assessmentDate: -1 })
      .skip(filters.skip)
      .limit(filters.limit),
    ChurnRisk.countDocuments(query),
  ]);

  return {
    rows: docs.map(mapChurnDoc),
    columns: CHURN_COLUMNS,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / filters.limit)),
    },
  };
}

export async function getActivityReport(filters) {
  const query = buildActivityQuery(filters);
  // Intentionally excludes metadata to prevent exporting unnecessary details.
  const [docs, totalItems] = await Promise.all([
    Activity.find(query)
      .select('user activityType feature description timestamp')
      .populate('user', 'name email')
      .sort({ timestamp: filters.sortOrder })
      .skip(filters.skip)
      .limit(filters.limit),
    Activity.countDocuments(query),
  ]);

  return {
    rows: docs.map(mapActivityDoc),
    columns: ACTIVITY_COLUMNS,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / filters.limit)),
    },
  };
}

// ---------- Streaming Export Cursors (With Safe Row Limit) ----------
export async function getCustomerExportCursor(filters) {
  const pipeline = buildCustomerPipeline(filters);
  const [countRes] = await User.aggregate([...pipeline, { $count: 'count' }]);
  const total = countRes?.count || 0;
  if (total > MAX_EXPORT_ROWS) throw createLimitError(total);

  return User.aggregate(pipeline).cursor({ batchSize: 200 });
}

export async function getSubscriptionExportCursor(filters) {
  const query = buildSubscriptionQuery(filters);
  const total = await Subscription.countDocuments(query);
  if (total > MAX_EXPORT_ROWS) throw createLimitError(total);

  const cursor = Subscription.find(query)
    .select('stripeSubscriptionId user planId billingInterval status createdAt trialEnd currentPeriodEnd canceledAt')
    .populate('user', 'name email')
    .sort({ createdAt: filters.sortOrder })
    .cursor({ batchSize: 200 });

  return (async function* mapStream() {
    for await (const doc of cursor) yield mapSubscriptionDoc(doc);
  })();
}

export async function getRevenueExportCursor(filters) {
  const query = buildInvoiceQuery(filters);
  const total = await Invoice.countDocuments(query);
  if (total > MAX_EXPORT_ROWS) throw createLimitError(total);

  const cursor = Invoice.find(query)
    .select('invoiceNumber stripeInvoiceId user subscription amountPaid amountDue currency status createdAt paidAt')
    .populate('user', 'name email')
    .populate('subscription', 'planId billingInterval')
    .sort({ createdAt: filters.sortOrder })
    .cursor({ batchSize: 200 });

  return (async function* mapStream() {
    for await (const doc of cursor) yield mapInvoiceDoc(doc);
  })();
}

export async function getChurnExportCursor(filters) {
  const query = buildChurnQuery(filters);
  const total = await ChurnRisk.countDocuments(query);
  if (total > MAX_EXPORT_ROWS) throw createLimitError(total);

  const cursor = ChurnRisk.find(query)
    .select('user riskScore riskLevel lastLoginAt recentUsageCount paymentRisk assessmentDate')
    .populate('user', 'name email')
    .sort({ riskScore: filters.sortOrder, assessmentDate: -1 })
    .cursor({ batchSize: 200 });

  return (async function* mapStream() {
    for await (const doc of cursor) yield mapChurnDoc(doc);
  })();
}

export async function getActivityExportCursor(filters) {
  const query = buildActivityQuery(filters);
  const total = await Activity.countDocuments(query);
  if (total > MAX_EXPORT_ROWS) throw createLimitError(total);

  const cursor = Activity.find(query)
    .select('user activityType feature description timestamp')
    .populate('user', 'name email')
    .sort({ timestamp: filters.sortOrder })
    .cursor({ batchSize: 200 });

  return (async function* mapStream() {
    for await (const doc of cursor) yield mapActivityDoc(doc);
  })();
}

