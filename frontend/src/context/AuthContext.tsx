import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
  authApi,
  registerUnauthorizedHandler,
} from '../api/client';
import { User } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  sessionMessage: string | null;
  clearSessionMessage: () => void;
  login: (email: string, password: string) => Promise<User>;
  register: (fullName: string, email: string, password: string) => Promise<User>;
  logout: (message?: string) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState<User | null>(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY) ? readStoredUser() : null,
  );
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);

  const logout = useCallback((message?: string) => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
    if (message) setSessionMessage(message);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      logout('Your session has expired or is invalid. Please sign in again.');
    });
    return () => registerUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const data = await authApi.login({ email, password });
    localStorage.setItem(TOKEN_STORAGE_KEY, data.accessToken);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data.user));
    setToken(data.accessToken);
    setUser(data.user);
    setSessionMessage(null);
    return data.user;
  }, []);

  const register = useCallback(
    async (fullName: string, email: string, password: string): Promise<User> => {
      return authApi.register({ fullName, email, password });
    },
    [],
  );

  const clearSessionMessage = useCallback(() => setSessionMessage(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        sessionMessage,
        clearSessionMessage,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
