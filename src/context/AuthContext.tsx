import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { apiFetch } from '../lib/api';
import type { PermissionKey, User } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: { name: string; email: string; phone: string; password: string }) => Promise<User>;
  staffLogin: (email: string, password: string, role?: 'ADMIN' | 'MANAGER') => Promise<User>;
  bootstrapManager: (payload: { name: string; email: string; phone: string; password: string }) => Promise<User>;
  refreshMe: () => Promise<User | null>;
  logout: () => void;
  hasPermission: (key: PermissionKey) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Hold bearer tokens strictly in React memory (never localStorage or sessionStorage).
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(
    async (payload: { name: string; email: string; phone: string; password: string }) => {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setToken(res.token);
      setUser(res.user);
      return res.user;
    },
    [],
  );

  const staffLogin = useCallback(async (email: string, password: string, role?: 'ADMIN' | 'MANAGER') => {
    const res = await apiFetch<{ token: string; user: User }>('/api/auth/staff-login', {
      method: 'POST',
      body: JSON.stringify({ email, password, role }),
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const bootstrapManager = useCallback(
    async (payload: { name: string; email: string; phone: string; password: string }) => {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/bootstrap-manager', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setToken(res.token);
      setUser(res.user);
      return res.user;
    },
    [],
  );

  const refreshMe = useCallback(async () => {
    if (!token) return null;
    try {
      const res = await apiFetch<{ user: User }>('/api/auth/me', { token });
      setUser(res.user);
      return res.user;
    } catch {
      setToken(null);
      setUser(null);
      return null;
    }
  }, [token]);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  const hasPermission = useCallback(
    (key: PermissionKey) => {
      if (!user) return false;
      if (user.role === 'MANAGER') return true;
      if (user.role !== 'ADMIN') return false;
      return Boolean(user.permissions?.[key]);
    },
    [user],
  );

  const value = useMemo(
    () => ({
      user,
      token,
      login,
      register,
      staffLogin,
      bootstrapManager,
      refreshMe,
      logout,
      hasPermission,
    }),
    [user, token, login, register, staffLogin, bootstrapManager, refreshMe, logout, hasPermission],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
