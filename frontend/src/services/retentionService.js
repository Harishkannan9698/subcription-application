import { apiClient } from './api';

export async function generateRecommendation(userId) {
  const response = await apiClient.post(
    `/admin/retention/generate/${encodeURIComponent(userId)}`
  );
  return response.data;
}

export async function getRecommendations(params = {}) {
  const response = await apiClient.get('/admin/retention', { params });
  return response.data;
}

export async function getRecommendationById(id) {
  const response = await apiClient.get(
    `/admin/retention/${encodeURIComponent(id)}`
  );
  return response.data;
}

export async function updateRecommendation(id, data) {
  const response = await apiClient.patch(
    `/admin/retention/${encodeURIComponent(id)}`,
    data
  );
  return response.data;
}

export async function getRetentionSummary() {
  const response = await apiClient.get('/admin/retention/summary');
  return response.data;
}

