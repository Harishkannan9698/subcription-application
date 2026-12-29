import { escapeHtml, wrapEmailLayout } from './baseTemplate.js';

export function buildRetentionEmail({
  customerName,
  subject,
  message,
  supportEmail = 'support@subscribebox.example',
  ctaUrl = null,
}) {
  const safeName = escapeHtml(customerName || 'there');
  // Escape untrusted AI/edited content strictly before turning newlines into <br />.
  const safeMessageHtml = escapeHtml(message).replace(/\r?\n/g, '<br />');
  const safeSupport = escapeHtml(supportEmail);

  const html = wrapEmailLayout({
    title: subject,
    preheader: 'A message from the SubscribeBox team',
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi ${safeName},</p>
      <div style="margin:0 0 16px;color:#E2E8F0;">${safeMessageHtml}</div>
      <p style="margin:16px 0 0;font-size:13px;color:#94A3B8;">
        Need assistance? Reply to this email or contact us at
        <a href="mailto:${safeSupport}" style="color:#93C5FD;">${safeSupport}</a>.
      </p>
    `,
    ctaLabel: ctaUrl ? 'Open My Account' : null,
    ctaUrl,
    footerNote:
      'Sent after administrator review from SubscribeBox customer support.',
  });

  const text = `Hi ${customerName || 'there'},\n\n${message}\n\nSupport: ${supportEmail}${
    ctaUrl ? `\nAccount: ${ctaUrl}` : ''
  }`;

  return { subject, html, text };
}

