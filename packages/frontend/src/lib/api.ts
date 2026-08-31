const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'https://api.beatmatch.app';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem('beat_match_token');
}

function setToken(token: string) {
  sessionStorage.setItem('beat_match_token', token);
}

export function clearToken() {
  sessionStorage.removeItem('beat_match_token');
}

export function isAuthenticated(): boolean {
  return !!getToken();
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401) {
    clearToken();
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(body.message || body.error || `Request failed (${res.status})`, res.status);
  }

  return res.json() as Promise<T>;
}

export async function login(username: string, password: string) {
  const data = await apiFetch<{ token: string; user: { id: string; username: string } }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  setToken(data.token);
  return data.user;
}

export async function register(username: string, password: string) {
  const data = await apiFetch<{ token: string; user: { id: string; username: string } }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  setToken(data.token);
  return data.user;
}

export async function logout() {
  clearToken();
}

export async function getMe() {
  return apiFetch<{ user: { sub: string; username: string } }>('/api/auth/me');
}
