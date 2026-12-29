import { escapeHtml, formatMoney, wrapEmailLayout } from './baseTemplate.js';

export function buildPaymentFailedEmail({
  customerName,
  invoiceNumber,
  amountDue,
  currency = 'usd',
  hostedInvoiceUrl = null,
  billingUrl = null,
}) {
  const subject = invoiceNumber
    ? `Action needed: Payment failed for invoice ${invoiceNumber}`
    : 'Action needed: Your SubscribeBox payment could not be processed';
  const safeName = escapeHtml(customerName || 'there');
  const safeInvoice = invoiceNumber ? escapeHtml(invoiceNumber) : 'Pending reference';
  const formattedAmount = escapeHtml(formatMoney(amountDue, currency));

  const html = wrapEmailLayout({
    title: 'Payment Failed — Action Needed',
    preheader: `Payment failed for ${invoiceNumber || 'your recent invoice'}.`,
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${safeName},</p>
      <p style="margin:0 0 14px;">We could not process your most recent SubscribeBox payment. Please update your payment method or retry the invoice to keep your subscription uninterrupted.</p>
      <div style="background:#101525;border:1px solid #27324A;border-radius:10px;padding:14px 16px;margin:0 0 12px;">
        <div><strong>Invoice:</strong> ${safeInvoice}</div>
        <div><strong>Amount Due:</strong> ${formattedAmount}</div>
        <div><strong>Status:</strong> Payment failed</div>
      </div>
    `,
    ctaLabel: hostedInvoiceUrl ? 'Pay Invoice on Stripe' : 'Open Billing History',
    ctaUrl: hostedInvoiceUrl || billingUrl,
    footerNote: 'Essential billing notification for your SubscribeBox account.',
  });

  const text = `Hi ${customerName || 'there'},\n\nYour recent SubscribeBox payment failed.\nInvoice: ${
    invoiceNumber || 'Pending reference'
  }\nAmount Due: ${formatMoney(amountDue, currency)}\n\nPlease review your billing here: ${
    hostedInvoiceUrl || billingUrl || ''
  }`;

  return { subject, html, text };
}

