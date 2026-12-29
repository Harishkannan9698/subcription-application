import { apiClient } from './api';

export async function trackActivity({ action, activityType, feature, description, metadata, eventId }) {
  const response = await apiClient.post('/activity/track', {
    action,
    activityType,
    feature,
    description,
    metadata,
    eventId,
  });
  return response.data;
}

export async function getMyActivity(params = {}) {
  const response = await apiClient.get('/activity/my-activity', { params });
  return response.data;
}

export async function getMyActivitySummary() {
  const response = await apiClient.get('/activity/my-summary');
  return response.data;
}

export async function getAdminActivity(params = {}) {
  const response = await apiClient.get('/admin/activity', { params });
  return response.data;
}

export async function getAdminActivitySummary() {
  const response = await apiClient.get('/admin/activity/summary');
  return response.data;
}

export async function getAdminUserActivity(userId, params = {}) {
  const response = await apiClient.get(
    `/admin/activity/${encodeURIComponent(userId)}`,
    { params }
  );
  return response.data;
}

