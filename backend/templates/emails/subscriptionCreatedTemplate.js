import { escapeHtml, wrapEmailLayout } from './baseTemplate.js';

export function buildSubscriptionCreatedEmail({
  customerName,
  planName,
  billingInterval,
  isTrialing = false,
  trialEndDate = null,
  dashboardUrl = null,
}) {
  const subject = isTrialing
    ? `Your 7-day ${planName} free trial has started`
    : `Your SubscribeBox ${planName} subscription is active`;
  const safeName = escapeHtml(customerName || 'there');
  const safePlan = escapeHtml(planName);
  const safeInterval = escapeHtml(billingInterval === 'year' ? 'Yearly' : 'Monthly');
  const trialNote = isTrialing
    ? `<p style="margin:0 0 14px;">No payment has been charged today. Your <strong>7-day free trial</strong> is active${
        trialEndDate ? ` until <strong>${escapeHtml(trialEndDate)}</strong>` : ''
      }.</p>`
    : `<p style="margin:0 0 14px;">Your paid subscription is now active on the <strong>${safeInterval}</strong> billing cycle.</p>`;

  const html = wrapEmailLayout({
    title: isTrialing ? 'Free Trial Activated' : 'Subscription Activated',
    preheader: `${planName} (${safeInterval}) is ready in SubscribeBox.`,
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${safeName},</p>
      ${trialNote}
      <div style="background:#101525;border:1px solid #27324A;border-radius:10px;padding:14px 16px;">
        <div><strong>Plan:</strong> ${safePlan}</div>
        <div><strong>Billing Interval:</strong> ${safeInterval}</div>
        <div><strong>Status:</strong> ${isTrialing ? 'Trialing (not yet billed)' : 'Active'}</div>
      </div>
    `,
    ctaLabel: 'Manage My Subscription',
    ctaUrl: dashboardUrl,
    footerNote: 'Essential subscription notification for your SubscribeBox account.',
  });

  const text = `Hi ${customerName || 'there'},\n\nYour SubscribeBox ${planName} (${safeInterval}) ${
    isTrialing
      ? `7-day free trial has started (no charge today${trialEndDate ? `, ends ${trialEndDate}` : ''}).`
      : 'subscription is now active.'
  }\n\nManage subscription: ${dashboardUrl || ''}`;

  return { subject, html, text };
}

