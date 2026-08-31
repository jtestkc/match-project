'use client';

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { isAuthenticated, getMe, logout as apiLogout } from '../lib/api';
import { loadSession } from '../lib/session';

interface User {
  sub: string;
  username: string;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  mode: 'spaces' | 'sparks';
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  logout: async () => {},
  refresh: async () => {},
  mode: 'spaces',
});

export function useAuth() {
  return useContext(AuthContext);
}

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const mode = loadSession() ? 'spaces' : 'sparks';

  const refresh = useCallback(async () => {
    if (!isAuthenticated()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await getMe();
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    await apiLogout();
    setUser(null);
    setLoading(false);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, logout, refresh, mode }}>
      {children}
    </AuthContext.Provider>
  );
}
