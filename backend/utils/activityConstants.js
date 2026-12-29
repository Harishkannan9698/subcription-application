export const ACTIVITY_TYPES = [
  'login',
  'page_view',
  'feature_used',
  'subscription_action',
  'invoice_action',
  'account_action',
];

export const ACTIVITY_FEATURES = [
  'authentication',
  'dashboard',
  'subscription',
  'billing',
  'invoices',
  'profile',
  'settings',
  'pricing',
];

export const ACTIVITY_ACTIONS = {
  customer_login: {
    activityType: 'login',
    feature: 'authentication',
    description: 'Customer logged in',
  },
  viewed_dashboard: {
    activityType: 'page_view',
    feature: 'dashboard',
    description: 'Viewed dashboard',
  },
  viewed_subscription: {
    activityType: 'page_view',
    feature: 'subscription',
    description: 'Viewed subscription',
  },
  viewed_billing: {
    activityType: 'feature_used',
    feature: 'billing',
    description: 'Viewed billing history',
  },
  viewed_invoice: {
    activityType: 'invoice_action',
    feature: 'invoices',
    description: 'Viewed invoice',
  },
  viewed_profile: {
    activityType: 'page_view',
    feature: 'profile',
    description: 'Viewed profile',
  },
  viewed_settings: {
    activityType: 'page_view',
    feature: 'settings',
    description: 'Viewed settings',
  },
  selected_plan: {
    activityType: 'feature_used',
    feature: 'pricing',
    description: 'Selected plan',
  },
  started_checkout: {
    activityType: 'subscription_action',
    feature: 'subscription',
    description: 'Started checkout',
  },
  requested_plan_change: {
    activityType: 'subscription_action',
    feature: 'subscription',
    description: 'Requested plan change',
  },
  scheduled_cancellation: {
    activityType: 'subscription_action',
    feature: 'subscription',
    description: 'Scheduled cancellation',
  },
  resumed_subscription: {
    activityType: 'subscription_action',
    feature: 'subscription',
    description: 'Resumed subscription',
  },
};

const FORBIDDEN_KEY_PATTERN =
  /(password|pass|token|jwt|secret|authorization|cookie|card|cvc|cvv|pan|ssn|api[-_]?key)/i;

export const MAX_METADATA_BYTES = 1024;
export const MAX_METADATA_KEYS = 10;

/**
 * Strips sensitive keys, caps key count/byte size, and returns a safe flat/simple metadata object.
 */
export function sanitizeMetadata(rawMetadata) {
  if (!rawMetadata || typeof rawMetadata !== 'object' || Array.isArray(rawMetadata)) {
    return {};
  }

  const safe = {};
  const entries = Object.entries(rawMetadata).slice(0, MAX_METADATA_KEYS);

  for (const [key, value] of entries) {
    if (FORBIDDEN_KEY_PATTERN.test(key)) {
      continue;
    }

    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      value === null
    ) {
      safe[key] = typeof value === 'string' ? value.slice(0, 160) : value;
    }
  }

  const serialized = JSON.stringify(safe);
  if (Buffer.byteLength(serialized, 'utf8') > MAX_METADATA_BYTES) {
    return {};
  }

  return safe;
}

