/**
 * Escapes HTML special characters to prevent HTML/script injection in emails.
 */
export function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isSafeHttpUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatMoney(amount, currency = 'usd') {
  const num = Number(amount);
  const safe = Number.isFinite(num) ? num : 0;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: String(currency || 'usd').toUpperCase(),
    }).format(safe);
  } catch {
    return `${safe.toFixed(2)} ${String(currency || 'USD').toUpperCase()}`;
  }
}

/**
 * Responsive SaaS HTML wrapper with SubscribeBox branding.
 */
export function wrapEmailLayout({
  title,
  preheader = '',
  bodyHtml,
  ctaLabel = null,
  ctaUrl = null,
  footerNote = 'You received this transactional message regarding your SubscribeBox account.',
}) {
  const safeTitle = escapeHtml(title);
  const safePreheader = escapeHtml(preheader);
  const safeFooter = escapeHtml(footerNote);
  const safeCta =
    ctaLabel && isSafeHttpUrl(ctaUrl)
      ? `<p style="margin:24px 0 8px;">
           <a href="${escapeHtml(ctaUrl)}"
              style="display:inline-block;padding:12px 22px;border-radius:8px;background:linear-gradient(135deg,#8B5CF6,#3B82F6);color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">
             ${escapeHtml(ctaLabel)}
           </a>
         </p>`
      : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${safeTitle}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#080B16;font-family:Inter,Arial,sans-serif;color:#F8FAFC;">
    <span style="display:none;max-height:0;overflow:hidden;">${safePreheader}</span>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#080B16;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#151C30;border:1px solid #27324A;border-radius:14px;overflow:hidden;">
            <tr>
              <td style="padding:20px 28px;background-color:#101525;border-bottom:1px solid #27324A;">
                <span style="font-size:18px;font-weight:700;color:#F8FAFC;letter-spacing:-0.02em;">SubscribeBox</span>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;font-size:14px;line-height:1.65;color:#E2E8F0;">
                <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;color:#F8FAFC;">${safeTitle}</h1>
                ${bodyHtml}
                ${safeCta}
              </td>
            </tr>
            <tr>
              <td style="padding:18px 28px;background-color:#101525;border-top:1px solid #27324A;font-size:12px;color:#94A3B8;line-height:1.5;">
                ${safeFooter}<br />
                &copy; ${new Date().getUTCFullYear()} SubscribeBox
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

