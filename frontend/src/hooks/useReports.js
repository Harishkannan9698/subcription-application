import { useCallback, useEffect, useState } from 'react';
import { extractApiError } from '../services/authService';
import { fetchReportPreview } from '../services/reportService';

export function useReports(reportType, filters) {
  const [rows, setRows] = useState([]);
  const [columns, setColumns] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    totalItems: 0,
    totalPages: 1,
  });
  const [generatedAt, setGeneratedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const {
    page,
    limit,
    sortOrder,
    from,
    to,
    planId,
    billingInterval,
    subscriptionStatus,
    invoiceStatus,
    riskLevel,
    activityType,
  } = filters;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit, sortOrder };
      if (from) params.from = from;
      if (to) params.to = to;
      if (planId && planId !== 'all') params.planId = planId;
      if (billingInterval && billingInterval !== 'all') {
        params.billingInterval = billingInterval;
      }
      if (subscriptionStatus && subscriptionStatus !== 'all') {
        params.subscriptionStatus = subscriptionStatus;
      }
      if (invoiceStatus && invoiceStatus !== 'all') {
        params.invoiceStatus = invoiceStatus;
      }
      if (riskLevel && riskLevel !== 'all') params.riskLevel = riskLevel;
      if (activityType && activityType !== 'all') params.activityType = activityType;

      const payload = await fetchReportPreview(reportType, params);
      setRows(payload?.data?.rows || []);
      setColumns(payload?.data?.columns || []);
      setPagination(
        payload?.data?.pagination || {
          page: 1,
          limit: 10,
          totalItems: 0,
          totalPages: 1,
        }
      );
      setGeneratedAt(payload?.data?.generatedAt || null);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load report preview.').message);
    } finally {
      setLoading(false);
    }
  }, [
    reportType,
    page,
    limit,
    sortOrder,
    from,
    to,
    planId,
    billingInterval,
    subscriptionStatus,
    invoiceStatus,
    riskLevel,
    activityType,
  ]);

  useEffect(() => {
    load();
  }, [load]);

  return { rows, columns, pagination, generatedAt, loading, error, refresh: load };
}

