import { apiClient } from './api';

export async function getEmailLogs(params = {}) {
  const response = await apiClient.get('/admin/emails', { params });
  return response.data;
}

export async function getEmailSummary() {
  const response = await apiClient.get('/admin/emails/summary');
  return response.data;
}

export async function getSmtpStatus() {
  const response = await apiClient.get('/admin/emails/smtp-status');
  return response.data;
}

export async function getEmailLogById(emailLogId) {
  const response = await apiClient.get(
    `/admin/emails/${encodeURIComponent(emailLogId)}`
  );
  return response.data;
}

export async function retryEmail(emailLogId) {
  const response = await apiClient.post(
    `/admin/emails/${encodeURIComponent(emailLogId)}/retry`
  );
  return response.data;
}

export async function sendRetentionEmail(recommendationId) {
  const response = await apiClient.post(
    `/admin/retention/${encodeURIComponent(recommendationId)}/send-email`
  );
  return response.data;
}

export async function getNotificationPreferences() {
  const response = await apiClient.get('/auth/notification-preferences');
  return response.data;
}

export async function updateNotificationPreferences(data) {
  const response = await apiClient.patch('/auth/notification-preferences', data);
  return response.data;
}

