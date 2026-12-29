import axios from 'axios';

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/$/, '');

// Use localhost fallback strictly during local Vite development.
// In production builds, VITE_API_BASE_URL must be configured in Vercel.
const API_BASE_URL =
  configuredBaseUrl || (import.meta.env.DEV ? 'http://localhost:5000/api' : '');

if (!API_BASE_URL && !import.meta.env.DEV) {
  console.error(
    '[SubscribeBox] VITE_API_BASE_URL is not configured for this production build.'
  );
}

/**
 * Storage key for the Bearer JWT.
 * Security trade-off (student note): localStorage keeps Bearer tokens easy to inspect
 * and send in API calls across page reloads, but is accessible to JavaScript (XSS risk).
 * Production SaaS apps often move tokens into HttpOnly, Secure, SameSite cookies with CSRF protection.
 */
export const TOKEN_STORAGE_KEY = 'subscribebox_token';

let unauthorizedHandler = null;

export function getStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
  } catch {
    // Ignore storage quota/privacy-mode errors safely.
  }
}

export function clearStoredToken() {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors safely.
  }
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

/**
 * Shared Axios instance configured from VITE_API_BASE_URL.
 * All API service modules reuse this client.
 */
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach Bearer token automatically to every outgoing API request when present.
apiClient.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Consistently handle expired/invalid tokens (401) across protected endpoints.
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isAuthCredentialRequest =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    if (status === 401 && !isAuthCredentialRequest) {
      clearStoredToken();
      if (typeof unauthorizedHandler === 'function') {
        unauthorizedHandler(error.response?.data);
      }
    }

    return Promise.reject(error);
  }
);

/**
 * Calls GET /api/health and returns an honest connection state:
 * - "online"   -> API reachable and MongoDB connected (HTTP 200)
 * - "degraded" -> API reachable, but MongoDB disconnected (HTTP 503)
 * - "offline"  -> API unreachable or unexpected failure
 */
export async function checkApiHealth() {
  try {
    const response = await apiClient.get('/health');
    const payload = response.data;

    return {
      status: 'online',
      message: payload?.message || 'SubscribeBox API is running.',
      data: payload?.data || null,
    };
  } catch (error) {
    // Backend responded with an HTTP error (e.g., 503 when MongoDB is disconnected)
    if (error.response?.data?.data?.server === 'online') {
      return {
        status: 'degraded',
        message:
          error.response.data.message ||
          'API is online, but the database is unavailable.',
        data: error.response.data.data,
      };
    }

    return {
      status: 'offline',
      message:
        'Unable to reach the SubscribeBox backend API. Verify that the server is running on port 5000.',
      data: null,
    };
  }
}

export { API_BASE_URL };
