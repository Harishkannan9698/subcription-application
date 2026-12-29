export const MAX_EXPORT_ROWS = 5000;

// Characters that can trigger spreadsheet formula execution in Excel / Sheets / Calc.
const FORMULA_INJECTION_REGEX = /^[=+\-@\t\r]/;

/**
 * Formats Date objects consistently in UTC without locale ambiguity.
 */
export function formatCsvDate(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

/**
 * Escapes a single CSV value safely (RFC-4180 + formula injection mitigation).
 */
export function sanitizeCsvCell(rawValue) {
  if (rawValue === null || rawValue === undefined) {
    return '';
  }

  let str =
    rawValue instanceof Date ? formatCsvDate(rawValue) : String(rawValue);

  // Neutralize spreadsheet formula injection payloads.
  if (FORMULA_INJECTION_REGEX.test(str)) {
    str = `'${str}`;
  }

  // Quote values containing comma, quote, or newline characters.
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

export function buildCsvRow(values = []) {
  return values.map(sanitizeCsvCell).join(',') + '\r\n';
}

export function sanitizeFilename(name = 'report') {
  const safeBase = String(name)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const stamp = new Date().toISOString().slice(0, 10);
  return `subscribebox-${safeBase || 'report'}-${stamp}.csv`;
}

/**
 * Builds a complete CSV string from columns & rows (useful for unit tests & small exports).
 */
export function generateCsvString(columns, rows = []) {
  const header = buildCsvRow(columns.map((col) => col.header));
  const body = rows
    .map((row) =>
      buildCsvRow(columns.map((col) => (col.value ? col.value(row) : row[col.key])))
    )
    .join('');
  return `\uFEFF${header}${body}`;
}

/**
 * Streams a UTF-8 CSV directly to an Express HTTP response without buffering huge files.
 */
export async function streamCsvResponse(res, { reportName, columns, rowIterable }) {
  const filename = sanitizeFilename(reportName);

  res.status(200);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  // UTF-8 BOM ensures Excel opens special characters correctly.
  res.write('\uFEFF');
  res.write(buildCsvRow(columns.map((col) => col.header)));

  for await (const row of rowIterable) {
    const line = buildCsvRow(
      columns.map((col) => (col.value ? col.value(row) : row[col.key]))
    );
    if (!res.write(line)) {
      await new Promise((resolve) => res.once('drain', resolve));
    }
  }

  res.end();
}

