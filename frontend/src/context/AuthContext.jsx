import { createContext, useCallback, useEffect, useState } from 'react';
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from '../services/api';
import {
  extractApiError,
  fetchCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from '../services/authService';

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [isLoading, setIsLoading] = useState(true);

  const clearAuthState = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const existingToken = getStoredToken();
    if (!existingToken) {
      clearAuthState();
      return null;
    }

    try {
      const payload = await fetchCurrentUser();
      const loadedUser = payload?.data?.user || null;
      setToken(existingToken);
      setUser(loadedUser);
      return loadedUser;
    } catch {
      clearAuthState();
      return null;
    }
  }, [clearAuthState]);

  // Restore session on initial load by validating the stored token with GET /api/auth/me.
  useEffect(() => {
    let active = true;

    async function restoreSession() {
      const existingToken = getStoredToken();
      if (!existingToken) {
        if (active) setIsLoading(false);
        return;
      }

      try {
        const payload = await fetchCurrentUser();
        if (active) {
          setToken(existingToken);
          setUser(payload?.data?.user || null);
        }
      } catch {
        if (active) {
          clearAuthState();
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, [clearAuthState]);

  // Clear React state whenever Axios receives a 401 on a protected request.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearAuthState();
    });
    return () => setUnauthorizedHandler(null);
  }, [clearAuthState]);

  const login = useCallback(async ({ email, password }) => {
    try {
      const payload = await loginUser({ email, password });
      const nextToken = payload?.data?.token;
      const nextUser = payload?.data?.user;

      if (!nextToken || !nextUser) {
        return {
          success: false,
          message: 'Unexpected login response from the server.',
          fieldErrors: {},
        };
      }

      setStoredToken(nextToken);
      setToken(nextToken);
      setUser(nextUser);

      return { success: true, user: nextUser, message: payload.message };
    } catch (error) {
      const parsed = extractApiError(error, 'Unable to sign in right now. Please try again.');
      return { success: false, ...parsed };
    }
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    try {
      const payload = await registerUser({ name, email, password });
      const nextToken = payload?.data?.token;
      const nextUser = payload?.data?.user;

      if (!nextToken || !nextUser) {
        return {
          success: false,
          message: 'Unexpected registration response from the server.',
          fieldErrors: {},
        };
      }

      setStoredToken(nextToken);
      setToken(nextToken);
      setUser(nextUser);

      return { success: true, user: nextUser, message: payload.message };
    } catch (error) {
      const parsed = extractApiError(error, 'Registration failed. Please try again.');
      return { success: false, ...parsed };
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await logoutUser();
      }
    } catch {
      // Proceed with local token cleanup even if the API is unreachable or token expired.
    } finally {
      clearAuthState();
    }
  }, [clearAuthState]);

  const value = {
    user,
    token,
    isAuthenticated: Boolean(user && token),
    isLoading,
    login,
    register,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

