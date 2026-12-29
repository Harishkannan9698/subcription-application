import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  generateRetentionRecommendation,
  validateRetentionOutput,
} from '../services/geminiRetentionService.js';
import { escapeHtml, isSafeHttpUrl } from '../templates/emails/baseTemplate.js';
import { buildPaymentFailedEmail } from '../templates/emails/paymentFailedTemplate.js';
import { buildRetentionEmail } from '../templates/emails/retentionTemplate.js';
import { buildSubscriptionCreatedEmail } from '../templates/emails/subscriptionCreatedTemplate.js';
import { sanitizeMetadata } from '../utils/activityConstants.js';

describe('Gemini AI Retention Validation & Safety', () => {
  const sampleContext = {
    customerName: 'Alex Tester',
    subscriptionPlan: 'professional',
    subscriptionStatus: 'active',
    billingInterval: 'month',
    triggeredRules: ['NO_LOGIN_7_DAYS'],
  };

  it('validates well-formed JSON and normalizes unknown offer types to none', () => {
    const result = validateRetentionOutput({
      recommendationType: 'engagement',
      suggestedStrategy: 'Send a helpful re-engagement check-in.',
      suggestedOffer: { type: 'free_yacht', description: 'Unapproved' },
      subject: 'Checking in from SubscribeBox',
      generatedMessage: 'Hi Alex, let us know if you need any help.',
      adminNextAction: 'Review before approving.',
    });
    assert.equal(result.suggestedOffer.type, 'none');
    assert.equal(result.recommendationType, 'engagement');
  });

  it('rejects invalid recommendationType and missing required fields', () => {
    assert.throws(() =>
      validateRetentionOutput({
        recommendationType: 'bogus',
        suggestedStrategy: 'x',
        subject: 'y',
        generatedMessage: 'z',
      })
    );
    assert.throws(() =>
      validateRetentionOutput({
        recommendationType: 'engagement',
        suggestedStrategy: '',
        subject: 'y',
        generatedMessage: 'z',
      })
    );
  });

  it('handles markdown-fenced JSON and repairs a malformed initial output once', async () => {
    let calls = 0;
    const mockClient = {
      models: {
        async generateContent() {
          calls += 1;
          if (calls === 1) {
            return { text: 'not valid json {' };
          }
          return {
            text: '```json\n{"recommendationType":"engagement","suggestedStrategy":"Check in","suggestedOffer":{"type":"none","description":"None"},"subject":"We miss you","generatedMessage":"Hi Alex!","adminNextAction":"Review"}\n```',
          };
        },
      },
    };

    const res = await generateRetentionRecommendation(sampleContext, mockClient);
    assert.equal(calls, 2);
    assert.equal(res.recommendation.subject, 'We miss you');
  });

  it('returns 502 AI_INVALID_OUTPUT when both attempts return invalid JSON', async () => {
    const mockClient = {
      models: {
        async generateContent() {
          return { text: 'still invalid' };
        },
      },
    };
    await assert.rejects(
      () => generateRetentionRecommendation(sampleContext, mockClient),
      (err) => err.statusCode === 502 && err.code === 'AI_INVALID_OUTPUT'
    );
  });

  it('maps 429 rate-limit errors cleanly', async () => {
    const mockClient = {
      models: {
        async generateContent() {
          const e = new Error('RESOURCE_EXHAUSTED quota exceeded');
          e.status = 429;
          throw e;
        },
      },
    };
    await assert.rejects(
      () => generateRetentionRecommendation(sampleContext, mockClient),
      (err) => err.statusCode === 429 && err.code === 'AI_RATE_LIMITED'
    );
  });
});

describe('Activity Metadata & Email Template Security', () => {
  it('strips sensitive keys from activity metadata', () => {
    const cleaned = sanitizeMetadata({
      planId: 'professional',
      password: 'secret',
      token: 'jwt-abc',
      cardNumber: '4242',
      api_key: 'sk_test_123',
      cvv: '123',
    });
    assert.deepEqual(cleaned, { planId: 'professional' });
  });

  it('escapes HTML injection payloads in email templates and blocks javascript: URLs', () => {
    assert.equal(escapeHtml('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');
    assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
    assert.equal(isSafeHttpUrl('https://subscribebox.example/billing'), true);

    const retention = buildRetentionEmail({
      customerName: '<b>Evil</b>',
      subject: 'Hello',
      message: 'Line 1\n<script>xss()</script>',
      ctaUrl: 'javascript:alert(1)',
    });
    assert.ok(!retention.html.includes('<script>'));
    assert.ok(!retention.html.includes('<b>Evil</b>'));
    assert.ok(!retention.html.includes('javascript:alert'));
  });

  it('distinguishes 7-day free trial activation from paid billing', () => {
    const trialMail = buildSubscriptionCreatedEmail({
      customerName: 'Pat',
      planName: 'professional',
      billingInterval: 'month',
      isTrialing: true,
      trialEndDate: 'Jan 5, 2027',
    });
    assert.match(trialMail.html, /trial/i);

    const failedMail = buildPaymentFailedEmail({
      customerName: 'Pat',
      invoiceNumber: 'INV-1001',
      amountDue: 19,
      currency: 'usd',
      hostedInvoiceUrl: 'https://invoice.stripe.com/i/test',
    });
    assert.ok(failedMail.html.includes('INV-1001'));
  });
});

