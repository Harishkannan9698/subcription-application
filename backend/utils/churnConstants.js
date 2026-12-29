export const CHURN_RULES = {
  NO_LOGIN_7_DAYS: {
    code: 'NO_LOGIN_7_DAYS',
    label: 'No login in last 7 days',
    points: 30,
  },
  FALLING_USAGE: {
    code: 'FALLING_USAGE',
    label: 'Feature usage dropped below 50%',
    points: 25,
  },
  FAILED_PAYMENT: {
    code: 'FAILED_PAYMENT',
    label: 'Unresolved failed payment',
    points: 40,
  },
};

export const CHURN_SCORE_MIN = 0;
export const CHURN_SCORE_MAX = 95;

export const RISK_LEVELS = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
};

export const DATA_QUALITY = {
  AVAILABLE: 'AVAILABLE',
  INSUFFICIENT: 'INSUFFICIENT',
  MISSING: 'MISSING',
};

export const ELIGIBLE_SUBSCRIPTION_STATUSES = [
  'trialing',
  'active',
  'past_due',
];

// Meaningful feature usage events only — explicitly excludes 'login'.
export const FEATURE_USAGE_ACTIVITY_TYPES = [
  'feature_used',
  'page_view',
  'subscription_action',
  'invoice_action',
];

/**
 * Classifies a 0–95 rule-based churn risk score into LOW, MEDIUM, or HIGH.
 */
export function classifyRiskLevel(score) {
  if (score >= 60) return RISK_LEVELS.HIGH;
  if (score >= 30) return RISK_LEVELS.MEDIUM;
  return RISK_LEVELS.LOW;
}

