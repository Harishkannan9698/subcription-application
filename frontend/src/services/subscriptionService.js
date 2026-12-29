import { apiClient } from './api';

export async function fetchPlans() {
  const response = await apiClient.get('/subscriptions/plans');
  return response.data;
}

export async function createCheckout({ planId, billingInterval }) {
  const response = await apiClient.post('/subscriptions/checkout', {
    planId,
    billingInterval,
  });
  return response.data;
}

export async function fetchMySubscription() {
  const response = await apiClient.get('/subscriptions/my-subscription');
  return response.data;
}

export async function cancelMySubscription() {
  const response = await apiClient.post('/subscriptions/cancel');
  return response.data;
}

export async function resumeMySubscription() {
  const response = await apiClient.post('/subscriptions/resume');
  return response.data;
}

export async function changeMyPlan({ planId, billingInterval }) {
  const response = await apiClient.post('/subscriptions/change-plan', {
    planId,
    billingInterval,
  });
  return response.data;
}

