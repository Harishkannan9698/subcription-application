import { apiClient } from './api';

export async function fetchReportPreview(reportType, params = {}) {
  const response = await apiClient.get(
    `/admin/reports/${encodeURIComponent(reportType)}`,
    { params }
  );
  return response.data;
}

function extractFilenameFromHeader(headerValue, fallbackName) {
  if (!headerValue) return fallbackName;
  const match = /filename="?([^";]+)"?/i.exec(headerValue);
  if (!match || !match[1]) return fallbackName;
  return match[1].replace(/[^a-zA-Z0-9._-]+/g, '-');
}

/**
 * Downloads a CSV export as a Blob via Axios (preserving Bearer auth header),
 * triggers a safe temporary browser download, and revokes the Object URL.
 */
export async function downloadReportCsv(reportType, params = {}) {
  try {
    const response = await apiClient.get(
      `/admin/reports/${encodeURIComponent(reportType)}/export`,
      {
        params,
        responseType: 'blob',
      }
    );

    const fallbackName = `subscribebox-${reportType}-report-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    const filename = extractFilenameFromHeader(
      response.headers?.['content-disposition'],
      fallbackName
    );

    const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
    const objectUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);

    return { success: true, filename };
  } catch (error) {
    // When Axios requests responseType: 'blob', error bodies arrive as Blobs too.
    let message = 'Failed to export CSV report.';
    if (error?.response?.data instanceof Blob) {
      try {
        const text = await error.response.data.text();
        const parsed = JSON.parse(text);
        if (parsed?.message) message = parsed.message;
      } catch {
        // Keep default fallback error message.
      }
    } else if (error?.response?.data?.message) {
      message = error.response.data.message;
    }

    return { success: false, message };
  }
}

