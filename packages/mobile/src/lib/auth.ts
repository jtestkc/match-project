import { config } from '../config';

const TOKEN_KEY = 'beat_match_token';

// Lazy-load SecureStore to avoid blocking JS thread during boot
let SecureStore: { getItemAsync: (key: string) => Promise<string | null>; setItemAsync: (key: string, value: string) => Promise<void>; deleteItemAsync: (key: string) => Promise<void> } | null = null;
function getSecureStore() {
  if (!SecureStore) {
    try { SecureStore = require('expo-secure-store'); } catch {}
  }
  return SecureStore;
}
const USER_KEY = 'beat_match_user';
const LAST_SESSION_KEY = 'beat_match_last_session';
const ONBOARDING_SEEN_KEY = 'beat_match_onboarding_seen';

export interface LastSession {
  sessionId: string;
  username: string;
  pin: string;
}

export interface AuthUser {
  id: string;
  username: string;
  email?: string | null;
  role?: string;
  admin?: boolean;
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/* ---- In-memory cache (mirrors SecureStore across hot-reloads / app life) ---- */
let memoryToken: string | null = null;
let memoryUser: AuthUser | null = null;

export async function getStoredToken(): Promise<string | null> {
  if (memoryToken !== null) return memoryToken;
  try {
    const store = getSecureStore();
    if (!store) return null;
    const token = await store.getItemAsync(TOKEN_KEY);
    if (token) memoryToken = token;
    return token;
  } catch {
    memoryToken = null;
    return null;
  }
}

export async function getStoredUser(): Promise<AuthUser | null> {
  if (memoryUser !== null) return memoryUser;
  try {
    const store = getSecureStore();
    if (!store) return null;
    const userJson = await store.getItemAsync(USER_KEY);
    if (userJson) {
      try {
        memoryUser = JSON.parse(userJson) as AuthUser;
      } catch {
        memoryUser = null;
      }
      return memoryUser;
    }
    return null;
  } catch {
    memoryUser = null;
    return null;
  }
}

export async function persistSession(session: AuthSession): Promise<void> {
  memoryToken = session.token;
  memoryUser = session.user;
  const store = getSecureStore();
  if (!store) return;
  await store.setItemAsync(TOKEN_KEY, session.token);
  await store.setItemAsync(USER_KEY, JSON.stringify(session.user));
}

export async function clearStoredSession(): Promise<void> {
  memoryToken = null;
  memoryUser = null;
  const store = getSecureStore();
  if (!store) return;
  await store.deleteItemAsync(TOKEN_KEY);
  await store.deleteItemAsync(USER_KEY);
}

/* ---- Last-joined session (for "resume last session" on the Spaces screen) ---- */
// `undefined` = not yet loaded (avoid re-reading SecureStore); `null` = loaded, none stored.
let memoryLastSession: LastSession | null | undefined = undefined;

export async function getLastSession(): Promise<LastSession | null> {
  if (memoryLastSession !== undefined) return memoryLastSession;
  try {
    const store = getSecureStore();
    if (!store) { memoryLastSession = null; return null; }
    const raw = await store.getItemAsync(LAST_SESSION_KEY);
    memoryLastSession = raw ? (JSON.parse(raw) as LastSession) : null;
  } catch {
    // SecureStore native module unavailable — treat as "no last session".
    memoryLastSession = null;
  }
  return memoryLastSession;
}

export async function saveLastSession(session: LastSession): Promise<void> {
  memoryLastSession = session;
  try {
    const store = getSecureStore();
    if (!store) return;
    await store.setItemAsync(LAST_SESSION_KEY, JSON.stringify(session));
  } catch {
    /* best-effort: in-memory copy is already set */
  }
}

export async function clearLastSession(): Promise<void> {
  memoryLastSession = null;
  try {
    const store = getSecureStore();
    if (!store) return;
    await store.deleteItemAsync(LAST_SESSION_KEY);
  } catch {
    /* noop */
  }
}

/* ---- Onboarding ---- */
let memoryOnboardingSeen: boolean | undefined = undefined;

export async function getOnboardingSeen(): Promise<boolean> {
  if (memoryOnboardingSeen !== undefined) return memoryOnboardingSeen;
  try {
    const store = getSecureStore();
    if (!store) { memoryOnboardingSeen = false; return false; }
    const val = await store.getItemAsync(ONBOARDING_SEEN_KEY);
    memoryOnboardingSeen = val === 'true';
  } catch {
    memoryOnboardingSeen = false;
  }
  return memoryOnboardingSeen;
}

export async function setOnboardingSeen(seen: boolean): Promise<void> {
  memoryOnboardingSeen = seen;
  try {
    const store = getSecureStore();
    if (!store) return;
    if (seen) await store.setItemAsync(ONBOARDING_SEEN_KEY, 'true');
    else await store.deleteItemAsync(ONBOARDING_SEEN_KEY);
  } catch {
    /* best-effort */
  }
}

/* ---- Single-flight token refresh ---- */
let isRefreshing = false;
let refreshQueue: Array<(token: string | null) => void> = [];

function enqueueRefresh(cb: (token: string | null) => void) {
  refreshQueue.push(cb);
}

function flushRefreshQueue(token: string | null) {
  const queue = refreshQueue;
  refreshQueue = [];
  queue.forEach(cb => cb(token));
}

async function refreshTokenOnce(): Promise<string | null> {
  if (isRefreshing) {
    return new Promise<string | null>(resolve => enqueueRefresh(resolve));
  }
  isRefreshing = true;
  try {
    const newToken = await refreshSession();
    return newToken;
  } finally {
    isRefreshing = false;
    flushRefreshQueue(await getStoredToken());
  }
}

/** POST /api/auth/refresh — mints a fresh JWT from the still-valid current token. */
export async function refreshSession(): Promise<string | null> {
  try {
    const token = await getStoredToken();
    if (!token) return null;
    const res = await fetch(`${config.apiBaseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      await clearStoredSession();
      return null;
    }
    const data = (await res.json()) as { token: string };
    if (!data.token) return null;
    const store = getSecureStore();
    if (!store) return null;
    await store.setItemAsync(TOKEN_KEY, data.token);
    memoryToken = data.token;
    return data.token;
  } catch {
    return null;
  }
}

/**
 * Authenticated fetch with automatic, single-flight refresh on 401.
 * Mirrors packages/frontend/lib/api.ts so mobile + web behave identically.
 */
export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string>),
  };

  const attempt = async (authToken: string | null) =>
    fetch(`${config.apiBaseUrl}${path}`, {
      ...options,
      headers: {
        ...headers,
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
    });

  let res = await attempt(token);

  if (res.status === 401 && token) {
    const refreshed = await refreshTokenOnce();
    if (refreshed) {
      res = await attempt(refreshed);
    } else {
      // refresh failed → session is dead; surface as auth error
      throw new ApiError('Authentication required', 401);
    }
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg = (body as { error?: string; message?: string }).error || (body as { message?: string }).message || `Request failed (${res.status})`;
    if (res.status === 401) throw new ApiError('Authentication required', 401);
    throw new ApiError(msg, res.status);
  }

  // 204 / empty bodies
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

//** On cold boot: returns the cached user if the token still validates (auto-refreshing once). */
export async function restoreSession(): Promise<AuthUser | null> {
  const cached = await getStoredUser();
  try {
    const data = await apiFetch<{ user: AuthUser }>('/api/auth/me');
    if (data?.user) {
      memoryUser = data.user;
      const store = getSecureStore();
      if (!store) return data.user;
      await store.setItemAsync(USER_KEY, JSON.stringify(data.user));
      return data.user;
    }
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    // network or transient → fall back to cached credentials rather than nuking session
    return cached;
  }
  return cached;
}

async function apiRequest<T>(path: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body) });
}

export async function register(username: string, email: string | undefined, password: string): Promise<AuthSession> {
  const session = await apiRequest<AuthSession>('/api/auth/register', { username, email, password });
  await persistSession(session);
  return session;
}

export async function login(username: string, password: string): Promise<AuthSession> {
  const session = await apiRequest<AuthSession>('/api/auth/login', { username, password });
  await persistSession(session);
  return session;
}

export async function validateToken(token: string): Promise<AuthUser | null> {
  try {
    const data = await apiFetch<{ user: AuthUser }>('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
    return data?.user ?? null;
  } catch {
    return null;
  }
}

/* ---- Password reset (client flow against backend reset-token endpoints) ---- */
export async function resetPasswordRequest(email: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) });
}

export async function resetPassword(token: string, password: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) });
}

export async function deleteAccount(): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/api/auth/account', { method: 'DELETE' });
}
