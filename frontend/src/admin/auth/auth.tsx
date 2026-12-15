import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, refreshCsrf, unwrap } from '../../api/client';
import type { components } from '../../api/schema';
import { markStaff } from '../../staffMark';

export type AuthState = components['schemas']['AuthState'];
export type Role = AuthState['roles'][number];

interface AuthApi {
  /** Undefined while the first answer of /auth/me is awaited. */
  state: AuthState | undefined;
  setState: (state: AuthState) => void;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthApi | null>(null);

/** Fired by the API client when an admin call answers 401: the session ended. */
export const AUTH_LOST_EVENT = 'lcd:auth-lost';

const ANONYMOUS: AuthState = { stage: 'ANONYMOUS', passkeys: 0, roles: [], mustChangePassword: false };

/** Who is signed in now; a fresh CSRF token first, because every sign-in step changes the session. */
async function loadState(): Promise<AuthState> {
  try {
    await refreshCsrf();
    return await unwrap(api.GET('/api/v1/auth/me'));
  } catch {
    return ANONYMOUS;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>();

  const refresh = useCallback(async () => {
    setState(await loadState());
  }, []);

  const logout = useCallback(async () => {
    await unwrap(api.POST('/api/v1/auth/logout')).catch(() => undefined);
    await refreshCsrf().catch(() => undefined);
    setState(ANONYMOUS);
  }, []);

  useEffect(() => {
    void loadState().then(setState);
    const lost = () => void refresh();
    window.addEventListener(AUTH_LOST_EVENT, lost);
    return () => window.removeEventListener(AUTH_LOST_EVENT, lost);
  }, [refresh]);

  // The site shows its "Admin" link by this note; a sign-out or an ended session removes it.
  useEffect(() => {
    if (state) markStaff(state.stage === 'FULL');
  }, [state]);

  const value = useMemo(() => ({ state, setState, refresh, logout }), [state, refresh, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthApi {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth outside AuthProvider');
  return auth;
}

/** The signed-in employee; use only inside the signed-in part of the admin. */
export function useStaff(): AuthState {
  const { state } = useAuth();
  if (!state || state.stage !== 'FULL') throw new Error('useStaff without a full sign-in');
  return state;
}

export function hasRole(state: AuthState, ...roles: Role[]): boolean {
  return roles.some((role) => state.roles.includes(role));
}
