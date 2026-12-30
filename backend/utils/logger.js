const REDACTED_KEYS =
  /(password|pass|token|jwt|secret|authorization|cookie|card|cvc|cvv|pan|ssn|api[-_]?key|smtpPassword)/i;

function sanitizeString(value = '') {
  return String(value)
    .replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://<redacted>@')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer <redacted>')
    .replace(/sk_(live|test)_[A-Za-z0-9]+/gi, 'sk_$1_<redacted>')
    .replace(/whsec_[A-Za-z0-9]+/gi, 'whsec_<redacted>');
}

export function sanitizeLogMeta(meta) {
  if (!meta || typeof meta !== 'object') return undefined;
  const clean = {};
  for (const [key, value] of Object.entries(meta)) {
    if (REDACTED_KEYS.test(key)) {
      clean[key] = '<redacted>';
    } else if (typeof value === 'string') {
      clean[key] = sanitizeString(value);
    } else if (value instanceof Error) {
      clean[key] = sanitizeString(value.message);
    } else if (
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      value === null
    ) {
      clean[key] = value;
    }
  }
  return clean;
}

function writeLog(level, category, message, meta = undefined) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    category,
    message: sanitizeString(message),
    ...(meta ? { meta: sanitizeLogMeta(meta) } : {}),
  };

  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (category, message, meta) => writeLog('info', category, message, meta),
  warn: (category, message, meta) => writeLog('warn', category, message, meta),
  error: (category, message, meta) => writeLog('error', category, message, meta),
};

