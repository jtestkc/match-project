import { getToken } from './api';

export const API_URL = process.env.NEXT_PUBLIC_API_URL || '';

// WS auth transport (ENG-1 contract, confirmed 2026-08-01):
// wss://<host>/ws?token=<jwt>. Browser WebSocket cannot set Authorization
// headers, so the JWT rides as a query param and the server rejects at the
// HTTP upgrade layer. Reconnect re-sends the token (buildWsUrl runs per
// connection). If the contract ever moves to a subprotocol/first-frame
// carrier, only this constant + buildWsUrl() need to change.
const WS_TOKEN_PARAM = 'token';

function isLocalHost(host: string): boolean {
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

export function getWsUrl(): string {
  if (typeof window === 'undefined') return '';
  if (process.env.NEXT_PUBLIC_WS_URL) return process.env.NEXT_PUBLIC_WS_URL;
  const host = window.location.hostname;
  if (isLocalHost(host)) return `ws://${host}:3001/ws`;
  if (API_URL) return `${API_URL.replace(/^http/, 'ws')}/ws`;
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${host}:3001/ws`;
}

// Attaches the JWT to the WS URL whenever one exists. The tokenless local
// mock/echo server ignores the query param, so local dev is unaffected; the
// deployed backend (ENG-1, strict enforcement) requires it.
export function buildWsUrl(): string {
  const base = getWsUrl();
  if (!base) return '';
  const token = getToken();
  if (!token) return base;
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}${WS_TOKEN_PARAM}=${encodeURIComponent(token)}`;
}

export function wsConnect(): WebSocket {
  return new WebSocket(buildWsUrl());
}

export function getApiUrl(): string {
  if (typeof window === 'undefined') return API_URL;
  const host = window.location.hostname;
  if (isLocalHost(host)) return `http://${host}:3001`;
  return API_URL;
}

export function getClientId(): string {
  if (typeof window === 'undefined') return '';
  // Per-tab storage: opening host + guest in the same browser must yield
  // distinct IDs, otherwise the backend conflates them (guest becomes "host",
  // host socket is overwritten, session shows a single listener).
  let id = sessionStorage.getItem('clientId');
  if (!id) {
    id = `client_${Math.random().toString(36).slice(2, 11)}`;
    sessionStorage.setItem('clientId', id);
  }
  return id;
}

export interface StoredSession {
  sessionId: string;
  username: string;
  isHost: boolean;
}

const SESSION_KEY = 'bm-session';

export function saveSession(session: StoredSession): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  localStorage.setItem('sessionId', session.sessionId);
  localStorage.setItem('username', session.username);
  localStorage.setItem('isHost', String(session.isHost));
}

export function loadSession(): StoredSession | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredSession;
    if (parsed && typeof parsed.sessionId === 'string' && parsed.sessionId) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem('sessionId');
  localStorage.removeItem('username');
  localStorage.removeItem('isHost');
}
