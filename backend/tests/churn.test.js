import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateChurnRules } from '../services/churnScoringService.js';
import { classifyRiskLevel, DATA_QUALITY } from '../utils/churnConstants.js';

const NOW = new Date('2026-12-29T12:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;

describe('Churn Scoring Engine Rules (0–95)', () => {
  it('Rule 1: adds +30 when no successful login for >= 7 days', () => {
    const exact7 = evaluateChurnRules({
      lastLoginAt: new Date(NOW.getTime() - 7 * DAY),
      previousUsageCount: 10,
      recentUsageCount: 10,
      totalInvoices: 1,
      unresolvedFailedInvoices: 0,
      subscriptionStatus: 'active',
      now: NOW,
    });
    assert.equal(exact7.riskScore, 30);
    assert.equal(exact7.riskLevel, 'MEDIUM');
    assert.deepEqual(exact7.triggeredRules, ['NO_LOGIN_7_DAYS']);
    assert.equal(exact7.loginRisk.points, 30);

    const recent = evaluateChurnRules({
      lastLoginAt: new Date(NOW.getTime() - 7 * DAY + 1000),
      previousUsageCount: 10,
      recentUsageCount: 10,
      totalInvoices: 1,
      unresolvedFailedInvoices: 0,
      subscriptionStatus: 'active',
      now: NOW,
    });
    assert.equal(recent.riskScore, 0);
    assert.equal(recent.riskLevel, 'LOW');
    assert.equal(recent.dataQuality.loginData, DATA_QUALITY.AVAILABLE);
  });

  it('Rule 1: marks missing login data instead of treating as healthy', () => {
    const missing = evaluateChurnRules({
      lastLoginAt: null,
      previousUsageCount: 0,
      recentUsageCount: 0,
      totalInvoices: 0,
      unresolvedFailedInvoices: 0,
      subscriptionStatus: 'trialing',
      now: NOW,
    });
    assert.equal(missing.riskScore, 0);
    assert.equal(missing.dataQuality.loginData, DATA_QUALITY.MISSING);
    assert.equal(missing.dataQuality.usageData, DATA_QUALITY.INSUFFICIENT);
    assert.equal(missing.dataQuality.paymentData, DATA_QUALITY.INSUFFICIENT);
  });

  it('Rule 2: adds +25 when recent 7d usage < 50% of previous 7d', () => {
    const falling = evaluateChurnRules({
      lastLoginAt: NOW,
      previousUsageCount: 10,
      recentUsageCount: 4,
      totalInvoices: 1,
      now: NOW,
    });
    assert.equal(falling.riskScore, 25);
    assert.equal(falling.riskLevel, 'LOW');
    assert.deepEqual(falling.triggeredRules, ['FALLING_USAGE']);

    // Exact 50% boundary must NOT trigger (< 50% only)
    const boundary = evaluateChurnRules({
      lastLoginAt: NOW,
      previousUsageCount: 10,
      recentUsageCount: 5,
      totalInvoices: 1,
      now: NOW,
    });
    assert.equal(boundary.riskScore, 0);
    assert.equal(boundary.usageRisk.triggered, false);

    // Zero previous usage marks insufficient history (does not trigger)
    const zeroPrev = evaluateChurnRules({
      lastLoginAt: NOW,
      previousUsageCount: 0,
      recentUsageCount: 3,
      totalInvoices: 1,
      now: NOW,
    });
    assert.equal(zeroPrev.riskScore, 0);
    assert.equal(zeroPrev.dataQuality.usageData, DATA_QUALITY.INSUFFICIENT);
  });

  it('Rule 3: adds +40 once for unresolved failed payment or past_due', () => {
    const singleFail = evaluateChurnRules({
      lastLoginAt: NOW,
      previousUsageCount: 10,
      recentUsageCount: 10,
      totalInvoices: 2,
      unresolvedFailedInvoices: 1,
      subscriptionStatus: 'active',
      now: NOW,
    });
    assert.equal(singleFail.riskScore, 40);
    assert.equal(singleFail.riskLevel, 'MEDIUM');
    assert.deepEqual(singleFail.triggeredRules, ['FAILED_PAYMENT']);

    // Multiple failed invoices must NOT stack above +40
    const multiFail = evaluateChurnRules({
      lastLoginAt: NOW,
      previousUsageCount: 10,
      recentUsageCount: 10,
      totalInvoices: 5,
      unresolvedFailedInvoices: 5,
      subscriptionStatus: 'past_due',
      now: NOW,
    });
    assert.equal(multiFail.riskScore, 40);
    assert.equal(multiFail.paymentRisk.points, 40);

    // past_due alone triggers +40 even if invoice count not synced yet
    const pastDueOnly = evaluateChurnRules({
      lastLoginAt: NOW,
      previousUsageCount: 10,
      recentUsageCount: 10,
      totalInvoices: 0,
      unresolvedFailedInvoices: 0,
      subscriptionStatus: 'past_due',
      now: NOW,
    });
    assert.equal(pastDueOnly.riskScore, 40);
    assert.deepEqual(pastDueOnly.triggeredRules, ['FAILED_PAYMENT']);

    // Resolved payment failure (0 unresolved, paid invoice exists)
    const resolved = evaluateChurnRules({
      lastLoginAt: NOW,
      previousUsageCount: 10,
      recentUsageCount: 10,
      totalInvoices: 3,
      unresolvedFailedInvoices: 0,
      subscriptionStatus: 'active',
      now: NOW,
    });
    assert.equal(resolved.riskScore, 0);
    assert.equal(resolved.dataQuality.paymentData, DATA_QUALITY.AVAILABLE);
  });

  it('Combines all three rules to max score 95 (HIGH)', () => {
    const allThree = evaluateChurnRules({
      lastLoginAt: new Date(NOW.getTime() - 14 * DAY),
      previousUsageCount: 20,
      recentUsageCount: 2,
      totalInvoices: 2,
      unresolvedFailedInvoices: 2,
      subscriptionStatus: 'past_due',
      now: NOW,
    });
    assert.equal(allThree.riskScore, 95);
    assert.equal(allThree.riskLevel, 'HIGH');
    assert.deepEqual(allThree.triggeredRules, [
      'NO_LOGIN_7_DAYS',
      'FALLING_USAGE',
      'FAILED_PAYMENT',
    ]);
  });

  it('Classifies exact threshold boundaries accurately', () => {
    assert.equal(classifyRiskLevel(0), 'LOW');
    assert.equal(classifyRiskLevel(29), 'LOW');
    assert.equal(classifyRiskLevel(30), 'MEDIUM');
    assert.equal(classifyRiskLevel(59), 'MEDIUM');
    assert.equal(classifyRiskLevel(60), 'HIGH');
    assert.equal(classifyRiskLevel(95), 'HIGH');
  });
});

