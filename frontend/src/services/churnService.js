import { apiClient } from './api';

export async function getChurnCustomers(params = {}) {
  const response = await apiClient.get('/admin/churn', { params });
  return response.data;
}

export async function getChurnCustomerDetails(userId) {
  const response = await apiClient.get(
    `/admin/churn/${encodeURIComponent(userId)}`
  );
  return response.data;
}

export async function runChurnAssessment() {
  const response = await apiClient.post('/admin/churn/run-assessment');
  return response.data;
}

export async function getChurnSummary() {
  const response = await apiClient.get('/admin/churn/summary');
  return response.data;
}

