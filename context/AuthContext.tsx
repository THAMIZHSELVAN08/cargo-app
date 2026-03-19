import * as SecureStore from 'expo-secure-store';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { login as loginApi } from '../services/authService';
import { setAuthToken } from '../services/http';

type AuthState = {
  token: string | null;
  driverName?: string | null;
};

type AuthContextValue = AuthState & {
  isBootstrapping: boolean;
  isSigningIn: boolean;
  signIn: (email: string, password: string) => Promise<{ ok: true } | { ok: false; message: string }>;
  signOut: () => Promise<void>;
};

const TOKEN_KEY = 'cargo_security_token';
const DRIVER_NAME_KEY = 'cargo_security_driver_name';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [driverName, setDriverName] = useState<string | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const storedToken = await SecureStore.getItemAsync(TOKEN_KEY);
        const storedName = await SecureStore.getItemAsync(DRIVER_NAME_KEY);
        if (cancelled) return;
        setToken(storedToken ?? null);
        setDriverName(storedName ?? null);
        setAuthToken(storedToken ?? null);
      } finally {
        if (!cancelled) setIsBootstrapping(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      driverName,
      isBootstrapping,
      isSigningIn,
      signIn: async (email, password) => {
        setIsSigningIn(true);
        try {
          const res = await loginApi(email.trim(), password);
          if (!res.ok) return { ok: false, message: res.error.message };
          if (!res.data.token) return { ok: false, message: 'Login failed: missing token.' };

          const name = res.data.driver?.name ?? null;

          await SecureStore.setItemAsync(TOKEN_KEY, res.data.token);
          if (name) await SecureStore.setItemAsync(DRIVER_NAME_KEY, name);

          setToken(res.data.token);
          setDriverName(name);
          setAuthToken(res.data.token);
          return { ok: true };
        } finally {
          setIsSigningIn(false);
        }
      },
      signOut: async () => {
        await SecureStore.deleteItemAsync(TOKEN_KEY);
        await SecureStore.deleteItemAsync(DRIVER_NAME_KEY);
        setToken(null);
        setDriverName(null);
        setAuthToken(null);
      },
    }),
    [token, driverName, isBootstrapping, isSigningIn]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

