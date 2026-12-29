import { apiClient } from './api';

export async function getAnalyticsOverview(params = {}) {
  const response = await apiClient.get('/admin/analytics/overview', { params });
  return response.data;
}

export async function getAnalyticsRevenue(params = {}) {
  const response = await apiClient.get('/admin/analytics/revenue', { params });
  return response.data;
}

export async function getAnalyticsCustomers(params = {}) {
  const response = await apiClient.get('/admin/analytics/customers', { params });
  return response.data;
}

export async function getAnalyticsSubscriptions(params = {}) {
  const response = await apiClient.get('/admin/analytics/subscriptions', { params });
  return response.data;
}

export async function getAnalyticsChurn(params = {}) {
  const response = await apiClient.get('/admin/analytics/churn', { params });
  return response.data;
}

export async function getAnalyticsRecentActivity(params = {}) {
  const response = await apiClient.get('/admin/analytics/recent-activity', { params });
  return response.data;
}

