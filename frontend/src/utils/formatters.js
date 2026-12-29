/**
 * Formatting utilities for currency, dates, initials, and status badge tones.
 */
export function formatCurrency(amount, currency = 'usd') {
  const numericAmount = Number(amount);
  const safeAmount = Number.isFinite(numericAmount) ? numericAmount : 0;
  const code = String(currency || 'usd').toUpperCase();

  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: safeAmount % 1 === 0 ? 0 : 2,
    }).format(safeAmount);
  } catch {
    return `${safeAmount.toFixed(2)} ${code}`;
  }
}

export function formatDate(dateString) {
  if (!dateString) return '—';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return String(dateString);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function getInitials(name = '') {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'SB'
  );
}

export function getStatusVariant(status = '') {
  const normalized = String(status).toLowerCase();
  if (['active', 'paid', 'low', 'online'].includes(normalized)) return 'success';
  if (['trialing', 'trial', 'medium', 'pending', 'open'].includes(normalized)) {
    return 'warning';
  }
  if (
    [
      'past due',
      'past_due',
      'canceled',
      'cancelled',
      'failed',
      'uncollectible',
      'high',
      'offline',
    ].includes(normalized)
  ) {
    return 'danger';
  }
  if (['draft', 'void'].includes(normalized)) return 'neutral';
  return 'neutral';
}

export function formatStatusLabel(status = '') {
  if (!status) return '—';
  return String(status)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function isSafeHttpsUrl(value) {
  if (!value || typeof value !== 'string') return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}
