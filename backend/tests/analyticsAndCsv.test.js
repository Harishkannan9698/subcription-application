import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseReportFilters } from '../services/reportService.js';
import {
  calculateArr,
  calculateChurnRate,
  calculateMrrFromSubscriptions,
  calculateRevenueGrowth,
  parseAnalyticsDateRange,
} from '../utils/analyticsHelpers.js';
import {
  generateCsvString,
  sanitizeCsvCell,
  sanitizeFilename,
} from '../utils/csvGenerator.js';

describe('Analytics Pure Calculations', () => {
  it('calculates MRR and ARR from active paid subscriptions only', () => {
    const mrr = calculateMrrFromSubscriptions([
      { status: 'active', planId: 'starter', billingInterval: 'month' }, // 9
      { status: 'active', planId: 'professional', billingInterval: 'month' }, // 19
      { status: 'active', planId: 'enterprise', billingInterval: 'year' }, // 490 / 12 = 40.8333...
      { status: 'trialing', planId: 'enterprise', billingInterval: 'month' }, // excluded
      { status: 'canceled', planId: 'professional', billingInterval: 'month' }, // excluded
      { status: 'past_due', planId: 'starter', billingInterval: 'month' }, // excluded
      { status: 'incomplete', planId: 'enterprise', billingInterval: 'year' }, // excluded
      { status: 'active', planId: 'unknown_plan', billingInterval: 'month' }, // ignored
    ]);

    assert.equal(mrr, Number((9 + 19 + 490 / 12).toFixed(2)));
    assert.equal(calculateArr(mrr), Number((mrr * 12).toFixed(2)));
  });

  it('handles churn rate formula and zero denominator safely', () => {
    const zeroDenom = calculateChurnRate(0, 0);
    assert.equal(zeroDenom.rate, null);
    assert.equal(zeroDenom.hasValidDenominator, false);

    const normal = calculateChurnRate(3, 20);
    assert.equal(normal.rate, 15);
    assert.equal(normal.hasValidDenominator, true);
  });

  it('handles revenue growth and zero prior baseline safely', () => {
    const noBase = calculateRevenueGrowth(150, 0);
    assert.equal(noBase.percentage, null);
    assert.equal(noBase.hasComparison, false);

    const growth = calculateRevenueGrowth(120, 80);
    assert.equal(growth.percentage, 50);
    assert.equal(growth.hasComparison, true);

    const decline = calculateRevenueGrowth(60, 100);
    assert.equal(decline.percentage, -40);
  });

  it('validates analytics date ranges and computes equal previous periods', () => {
    const ok = parseAnalyticsDateRange(
      { preset: '30d' },
      new Date('2026-12-29T12:00:00Z')
    );
    assert.equal(ok.error, null);
    const currDur = ok.range.end.getTime() - ok.range.start.getTime();
    const prevDur = ok.previousRange.end.getTime() - ok.previousRange.start.getTime();
    assert.equal(currDur, prevDur);

    const badPreset = parseAnalyticsDateRange({ preset: '999d' });
    assert.ok(badPreset.error);

    const reversed = parseAnalyticsDateRange({
      preset: 'custom',
      from: '2026-12-20',
      to: '2026-12-10',
    });
    assert.ok(reversed.error);
  });
});

describe('CSV Generator & Report Filters', () => {
  it('neutralizes spreadsheet formula injection and escapes RFC-4180 characters', () => {
    assert.equal(sanitizeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
    assert.equal(sanitizeCsvCell('+cmd|calc'), "'+cmd|calc");
    assert.equal(sanitizeCsvCell('-1+2'), "'-1+2");
    assert.equal(sanitizeCsvCell('@HYPERLINK("x")'), '"\'@HYPERLINK(""x"")"');
    assert.equal(sanitizeCsvCell('hello, world'), '"hello, world"');
    assert.equal(sanitizeCsvCell('say "hi"'), '"say ""hi"""');
    assert.equal(sanitizeCsvCell('line1\nline2'), '"line1\nline2"');
  });

  it('emits UTF-8 BOM and headers even for empty datasets', () => {
    const csv = generateCsvString(
      [
        { key: 'name', header: 'Name' },
        { key: 'amount', header: 'Amount' },
      ],
      []
    );
    assert.ok(csv.startsWith('\uFEFFName,Amount\r\n'));
  });

  it('sanitizes filenames against path traversal', () => {
    const name = sanitizeFilename('../../etc/passwd');
    assert.ok(!name.includes('..'));
    assert.ok(!name.includes('/'));
    assert.ok(name.endsWith('.csv'));
  });

  it('validates report filters strictly', () => {
    assert.equal(parseReportFilters({ planId: 'starter', riskLevel: 'high' }).error, null);
    assert.ok(parseReportFilters({ planId: 'invalid' }).error);
    assert.ok(parseReportFilters({ billingInterval: 'weekly' }).error);
    assert.ok(parseReportFilters({ invoiceStatus: 'hacked' }).error);
    assert.ok(parseReportFilters({ riskLevel: 'EXTREME' }).error);
    assert.ok(parseReportFilters({ from: '2026-12-30', to: '2026-12-01' }).error);
  });
});
