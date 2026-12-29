import { getPlanById } from '../config/plans.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export const ALLOWED_PRESETS = ['7d', '30d', '90d', '12m', 'custom'];

/**
 * Parses and validates analytics date filters in UTC.
 * Returns { range, previousRange, preset, error }.
 */
export function parseAnalyticsDateRange(query = {}, nowInput = new Date()) {
  const now = new Date(nowInput);
  const preset = String(query.preset || '30d').toLowerCase();

  if (!ALLOWED_PRESETS.includes(preset)) {
    return {
      error: `Invalid preset "${preset}". Allowed: ${ALLOWED_PRESETS.join(', ')}.`,
    };
  }

  let start;
  let end;

  if (preset === 'custom' || (query.from && query.to)) {
    if (!query.from || !query.to) {
      return {
        error: 'Both "from" and "to" dates (YYYY-MM-DD) are required for a custom range.',
      };
    }

    start = new Date(query.from);
    end = new Date(query.to);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return { error: 'Invalid date format. Use YYYY-MM-DD.' };
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(String(query.from))) {
      start.setUTCHours(0, 0, 0, 0);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(query.to))) {
      end.setUTCHours(23, 59, 59, 999);
    }

    if (start > end) {
      return { error: '"from" date cannot be later than "to" date.' };
    }
  } else {
    end = new Date(now);
    end.setUTCHours(23, 59, 59, 999);

    start = new Date(end);
    const daysMap = { '7d': 7, '30d': 30, '90d': 90, '12m': 365 };
    const days = daysMap[preset] || 30;
    start.setUTCDate(start.getUTCDate() - (days - 1));
    start.setUTCHours(0, 0, 0, 0);
  }

  const durationMs = Math.max(DAY_MS, end.getTime() - start.getTime() + 1);
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - durationMs + 1);

  return {
    preset: query.from && query.to ? 'custom' : preset,
    range: { start, end },
    previousRange: { start: prevStart, end: prevEnd },
    error: null,
  };
}

/**
 * Pure MRR calculation from active paid subscriptions ONLY.
 * Excludes trialing, canceled, incomplete, past_due, etc.
 * Normalizes yearly plans by dividing annual recurring price by 12.
 */
export function calculateMrrFromSubscriptions(subscriptions = []) {
  let rawMrr = 0;

  for (const sub of subscriptions) {
    if (!sub || sub.status !== 'active') {
      continue;
    }

    const plan = getPlanById(sub.planId);
    if (!plan) {
      continue;
    }

    if (sub.billingInterval === 'year') {
      rawMrr += plan.yearlyPrice / 12;
    } else if (sub.billingInterval === 'month') {
      rawMrr += plan.monthlyPrice;
    }
  }

  return Number(rawMrr.toFixed(2));
}

/**
 * Pure ARR calculation: normalized MRR × 12.
 */
export function calculateArr(mrr) {
  return Number((Number(mrr || 0) * 12).toFixed(2));
}

/**
 * Pure Churn Rate calculation:
 * (canceled during period / active at start of period) × 100.
 * Returns null when denominator is 0 instead of NaN/Infinity.
 */
export function calculateChurnRate(canceledDuringPeriod, activeAtPeriodStart) {
  const canceled = Number(canceledDuringPeriod || 0);
  const activeStart = Number(activeAtPeriodStart || 0);

  if (activeStart <= 0) {
    return {
      rate: null,
      hasValidDenominator: false,
      canceledDuringPeriod: canceled,
      activeAtPeriodStart: activeStart,
    };
  }

  return {
    rate: Number(((canceled / activeStart) * 100).toFixed(2)),
    hasValidDenominator: true,
    canceledDuringPeriod: canceled,
    activeAtPeriodStart: activeStart,
  };
}

/**
 * Pure Revenue Growth calculation comparing current vs previous equivalent period.
 * Returns percentage: null when previous period revenue is 0.
 */
export function calculateRevenueGrowth(currentRevenue, previousRevenue) {
  const current = Number(currentRevenue || 0);
  const previous = Number(previousRevenue || 0);

  if (previous <= 0) {
    return {
      current: Number(current.toFixed(2)),
      previous: Number(previous.toFixed(2)),
      percentage: null,
      hasComparison: false,
    };
  }

  return {
    current: Number(current.toFixed(2)),
    previous: Number(previous.toFixed(2)),
    percentage: Number((((current - previous) / previous) * 100).toFixed(2)),
    hasComparison: true,
  };
}

