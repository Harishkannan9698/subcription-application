import { escapeHtml, wrapEmailLayout } from './baseTemplate.js';

export function buildSubscriptionCanceledEmail({
  customerName,
  planName,
  effectiveDate = null,
  pricingUrl = null,
}) {
  const subject = 'Your SubscribeBox subscription has been canceled';
  const safeName = escapeHtml(customerName || 'there');
  const safePlan = escapeHtml(planName || 'SubscribeBox');

  const html = wrapEmailLayout({
    title: 'Subscription Canceled',
    preheader: `Your ${planName || 'SubscribeBox'} subscription has ended.`,
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${safeName},</p>
      <p style="margin:0 0 14px;">This confirms that your <strong>${safePlan}</strong> subscription has been canceled${
        effectiveDate ? ` as of <strong>${escapeHtml(effectiveDate)}</strong>` : ''
      }. You will not be billed again unless you start a new subscription.</p>
    `,
    ctaLabel: 'Explore Plans Anytime',
    ctaUrl: pricingUrl,
    footerNote: 'Essential subscription notification for your SubscribeBox account.',
  });

  const text = `Hi ${customerName || 'there'},\n\nYour ${
    planName || 'SubscribeBox'
  } subscription has been canceled${effectiveDate ? ` as of ${effectiveDate}` : ''}.\n\nExplore plans: ${
    pricingUrl || ''
  }`;

  return { subject, html, text };
}

