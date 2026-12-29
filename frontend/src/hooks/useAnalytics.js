import { useCallback, useEffect, useState } from 'react';
import {
  getAnalyticsChurn,
  getAnalyticsCustomers,
  getAnalyticsOverview,
  getAnalyticsRecentActivity,
  getAnalyticsRevenue,
  getAnalyticsSubscriptions,
} from '../services/analyticsService';
import { extractApiError } from '../services/authService';

export function useAnalytics(filter) {
  const [data, setData] = useState({
    overview: null,
    revenue: null,
    customers: null,
    subscriptions: null,
    churn: null,
    recentActivity: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const preset = filter.preset;
  const from = filter.from;
  const to = filter.to;

  const fetchAll = useCallback(async () => {
    const params = preset === 'custom' ? { preset: 'custom', from, to } : { preset };

    if (preset === 'custom' && (!from || !to)) {
      return;
    }

    setLoading(true);
    setError('');

    try {
      const [overview, revenue, customers, subscriptions, churn, recent] =
        await Promise.all([
          getAnalyticsOverview(params),
          getAnalyticsRevenue(params),
          getAnalyticsCustomers(params),
          getAnalyticsSubscriptions(params),
          getAnalyticsChurn(params),
          getAnalyticsRecentActivity({ limit: 10 }),
        ]);

      setData({
        overview: overview?.data || null,
        revenue: revenue?.data || null,
        customers: customers?.data || null,
        subscriptions: subscriptions?.data || null,
        churn: churn?.data || null,
        recentActivity: recent?.data?.items || [],
      });
    } catch (err) {
      setError(extractApiError(err, 'Unable to load analytics data.').message);
    } finally {
      setLoading(false);
    }
  }, [preset, from, to]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  return { ...data, loading, error, refresh: fetchAll };
}

