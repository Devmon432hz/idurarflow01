import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { base44, setToken, clearToken } from '@/api/base44Client';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [appPublicSettings, setAppPublicSettings] = useState({
    id: 'local',
    public_settings: {
      auth_required: false,
      app_name: 'Iduara Flow ERP',
      currency: 'INR',
      mode: 'local',
    },
  });

  const checkUserAuth = useCallback(async () => {
    const token = localStorage.getItem('iduara_token');
    if (!token) {
      setIsAuthenticated(false);
      setUser(null);
      setIsLoadingAuth(false);
      setAuthChecked(true);
      return;
    }

    try {
      setIsLoadingAuth(true);
      const currentUser = await base44.auth.me();
      setUser(currentUser);
      setIsAuthenticated(true);
      setAuthError(null);
    } catch (error) {
      console.warn('[Auth] Token invalid or expired:', error.message);
      clearToken();
      setIsAuthenticated(false);
      setUser(null);
      // Only set auth error if NOT on the first-run no-user scenario
      if (error.status === 401 || error.status === 403) {
        setAuthError({ type: 'auth_required', message: 'Please log in.' });
      }
    } finally {
      setIsLoadingAuth(false);
      setAuthChecked(true);
    }
  }, []);

  // On mount: check if we have a stored token and validate it
  useEffect(() => {
    checkUserAuth();
  }, [checkUserAuth]);

  const login = async (email, password) => {
    const result = await base44.auth.login(email, password);
    setUser(result.user);
    setIsAuthenticated(true);
    setAuthError(null);
    return result;
  };

  const register = async (full_name, email, password) => {
    const result = await base44.auth.register(full_name, email, password);
    setUser(result.user);
    setIsAuthenticated(true);
    setAuthError(null);
    return result;
  };

  const logout = (shouldRedirect = true) => {
    clearToken();
    setUser(null);
    setIsAuthenticated(false);
    setAuthChecked(false);
    if (shouldRedirect) {
      window.location.href = '/';
    }
  };

  const navigateToLogin = () => {
    window.location.href = '/login';
  };

  const checkAppState = useCallback(async () => {
    await checkUserAuth();
  }, [checkUserAuth]);

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated,
      isLoadingAuth,
      isLoadingPublicSettings,
      authError,
      appPublicSettings,
      authChecked,
      login,
      register,
      logout,
      navigateToLogin,
      checkUserAuth,
      checkAppState,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
