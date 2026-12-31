import { apiClient } from './api';

/**
 * Extracts a safe, readable message and optional field errors from an Axios error.
 */
export function extractApiError(error, fallbackMessage = 'Request failed. Please try again.') {
  const responseData = error?.response?.data;
  const fieldErrors = {};

  if (Array.isArray(responseData?.error?.details)) {
    responseData.error.details.forEach((detail) => {
      if (detail.field && detail.message) {
        fieldErrors[detail.field] = detail.message;
      }
    });
  }

  return {
    message:
      responseData?.message ||
      (error?.code === 'ECONNABORTED'
        ? 'The server took too long to respond. Verify MongoDB is connected and try again.'
        : error?.code === 'ERR_NETWORK'
          ? 'Unable to connect to the backend server. Ensure the API is running.'
          : fallbackMessage),
    code: responseData?.error?.code || 'REQUEST_ERROR',
    status: error?.response?.status || 0,
    fieldErrors,
  };
}

export async function registerUser({ name, email, password }) {
  const response = await apiClient.post('/auth/register', {
    name,
    email,
    password,
  });
  return response.data;
}

export async function loginUser({ email, password }) {
  const response = await apiClient.post('/auth/login', {
    email,
    password,
  });
  return response.data;
}

export async function fetchCurrentUser() {
  const response = await apiClient.get('/auth/me');
  return response.data;
}

export async function logoutUser() {
  const response = await apiClient.post('/auth/logout');
  return response.data;
}

