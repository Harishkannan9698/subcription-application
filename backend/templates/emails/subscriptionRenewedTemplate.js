import { escapeHtml, formatMoney, wrapEmailLayout } from './baseTemplate.js';

export function buildSubscriptionRenewedEmail({
  customerName,
  planName,
  amountPaid,
  currency = 'usd',
  invoiceNumber = null,
  billingUrl = null,
}) {
  const subject = `Your SubscribeBox ${planName || ''} subscription renewed`.replace(/\s+/g, ' ');
  const safeName = escapeHtml(customerName || 'there');
  const safePlan = escapeHtml(planName || 'SubscribeBox');
  const formattedAmount = escapeHtml(formatMoney(amountPaid, currency));

  const html = wrapEmailLayout({
    title: 'Subscription Renewed',
    preheader: `Your ${planName || 'SubscribeBox'} subscription renewed successfully.`,
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${safeName},</p>
      <p style="margin:0 0 14px;">Your <strong>${safePlan}</strong> subscription has renewed for the next billing cycle and payment was confirmed by Stripe.</p>
      <div style="background:#101525;border:1px solid #27324A;border-radius:10px;padding:14px 16px;">
        <div><strong>Plan:</strong> ${safePlan}</div>
        ${invoiceNumber ? `<div><strong>Invoice:</strong> ${escapeHtml(invoiceNumber)}</div>` : ''}
        <div><strong>Amount Paid:</strong> ${formattedAmount}</div>
      </div>
    `,
    ctaLabel: 'View Billing History',
    ctaUrl: billingUrl,
    footerNote: 'Essential renewal confirmation for your SubscribeBox account.',
  });

  const text = `Hi ${customerName || 'there'},\n\nYour ${
    planName || 'SubscribeBox'
  } subscription renewed successfully.\nAmount Paid: ${formatMoney(amountPaid, currency)}${
    invoiceNumber ? `\nInvoice: ${invoiceNumber}` : ''
  }\n\nBilling history: ${billingUrl || ''}`;

  return { subject, html, text };
}

