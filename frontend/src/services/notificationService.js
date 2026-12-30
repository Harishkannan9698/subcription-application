import { apiClient } from './api';

export async function fetchMyNotifications(params = {}) {
  const response = await apiClient.get('/notifications', { params });
  return response.data;
}

export async function markNotificationRead(id) {
  const response = await apiClient.patch(`/notifications/${encodeURIComponent(id)}/read`);
  return response.data;
}

export async function markAllNotificationsRead() {
  const response = await apiClient.patch('/notifications/read-all');
  return response.data;
}

export async function completeCustomerOnboarding() {
  const response = await apiClient.patch('/auth/onboarding');
  return response.data;
}

