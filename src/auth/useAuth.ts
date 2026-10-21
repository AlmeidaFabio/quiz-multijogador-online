import { useCallback, useEffect, useState } from 'react';

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
};

type AuthState = {
  user: AuthUser | null;
  enabled: boolean;
  isLoading: boolean;
};

const initialState: AuthState = { user: null, enabled: false, isLoading: true };

export function useAuth() {
  const [state, setState] = useState<AuthState>(initialState);

  const refresh = useCallback(async () => {
    setState((current) => ({ ...current, isLoading: true }));
    try {
      const [meResponse, configResponse] = await Promise.all([
        fetch('/api/auth/me'),
        fetch('/api/auth/config')
      ]);
      const me = meResponse.ok ? await meResponse.json() as { user: AuthUser | null } : { user: null };
      const config = configResponse.ok ? await configResponse.json() as { enabled: boolean } : { enabled: false };
      setState({ user: me.user, enabled: config.enabled, isLoading: false });
    } catch {
      setState({ user: null, enabled: false, isLoading: false });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback((returnTo = '/') => {
    window.location.assign(`/auth/google?returnTo=${encodeURIComponent(returnTo)}`);
  }, []);

  const logout = useCallback(async (): Promise<boolean> => {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (response.ok) {
        setState((current) => ({ ...current, user: null }));
        return true;
      }
    } catch {
      // Mantém o usuário atual e tenta restaurar o estado real abaixo.
    }
    await refresh();
    return false;
  }, [refresh]);

  return { ...state, refresh, login, logout };
}
