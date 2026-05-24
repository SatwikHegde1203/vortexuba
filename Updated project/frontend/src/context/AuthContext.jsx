import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, clearStoredAuth, getStoredAuth, setStoredAuth } from '../services/api';

const AuthContext = createContext(null);

function readAuthFromStorage() {
  const auth = getStoredAuth();
  if (!auth.token || !auth.role || !auth.email || !auth.userId) {
    return null;
  }
  return {
    token: auth.token,
    user: {
      id: Number(auth.userId),
      email: auth.email,
      role: auth.role,
    },
  };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readAuthFromStorage());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const bootstrap = async () => {
      const auth = readAuthFromStorage();
      if (!auth) {
        if (mounted) setLoading(false);
        return;
      }

      try {
        const me = await api.getCurrentUser();
        if (!mounted) return;
        const normalized = {
          token: auth.token,
          user: {
            id: Number(me.id),
            email: me.email,
            role: me.role,
          },
        };
        setSession(normalized);
        setStoredAuth({
          access_token: auth.token,
          role: me.role,
          email: me.email,
          user_id: me.id,
        });
      } catch {
        clearStoredAuth();
        if (mounted) setSession(null);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  const login = async (email, password, captcha = {}) => {
    const response = await api.login({
      email,
      password,
      captcha_token: captcha.token,
      captcha_answer: captcha.answer,
    });
    setStoredAuth(response);
    setSession({
      token: response.access_token,
      user: {
        id: Number(response.user_id),
        email: response.email,
        role: response.role,
      },
    });
    return response;
  };

  const logout = () => {
    clearStoredAuth();
    setSession(null);
  };

  const value = useMemo(
    () => ({
      token: session?.token || null,
      user: session?.user || null,
      role: session?.user?.role || null,
      isAuthenticated: Boolean(session?.token),
      loading,
      login,
      logout,
    }),
    [session, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
