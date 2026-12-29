import { escapeHtml, formatMoney, wrapEmailLayout } from './baseTemplate.js';

export function buildPaymentSuccessEmail({
  customerName,
  invoiceNumber,
  amountPaid,
  currency = 'usd',
  hostedInvoiceUrl = null,
  billingUrl = null,
}) {
  const subject = invoiceNumber
    ? `Payment received: Invoice ${invoiceNumber}`
    : 'Payment received for your SubscribeBox subscription';
  const safeName = escapeHtml(customerName || 'there');
  const safeInvoice = invoiceNumber ? escapeHtml(invoiceNumber) : 'Confirmed receipt';
  const formattedAmount = escapeHtml(formatMoney(amountPaid, currency));

  const html = wrapEmailLayout({
    title: 'Payment Received',
    preheader: `We received ${formatMoney(amountPaid, currency)} for your subscription.`,
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${safeName},</p>
      <p style="margin:0 0 14px;">Thank you! Stripe has confirmed your payment for SubscribeBox.</p>
      <div style="background:#101525;border:1px solid #27324A;border-radius:10px;padding:14px 16px;margin:0 0 12px;">
        <div><strong>Invoice:</strong> ${safeInvoice}</div>
        <div><strong>Amount Paid:</strong> ${formattedAmount}</div>
        <div><strong>Status:</strong> Paid</div>
      </div>
    `,
    ctaLabel: hostedInvoiceUrl ? 'View Stripe Invoice' : 'Open Billing History',
    ctaUrl: hostedInvoiceUrl || billingUrl,
    footerNote: 'Essential billing receipt notification for your SubscribeBox account.',
  });

  const text = `Hi ${customerName || 'there'},\n\nThank you! Your SubscribeBox payment was confirmed.\nInvoice: ${
    invoiceNumber || 'Confirmed receipt'
  }\nAmount Paid: ${formatMoney(amountPaid, currency)}\n\nView details: ${
    hostedInvoiceUrl || billingUrl || ''
  }`;

  return { subject, html, text };
}

