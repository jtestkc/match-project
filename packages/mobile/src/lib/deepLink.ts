import { Linking } from 'react-native';

export interface JoinLinkTarget {
  sessionId: string;
  username?: string;
  pin?: string;
}

/**
 * Parses a `beatmatch://join/:sessionId?pin=XXXX&username=foo` deep link.
 * Returns null for non-join / malformed URLs. Does NOT rely on the global
 * `URL` constructor (not guaranteed polyfilled in all RN builds) — manual
 * parsing keeps this runtime-independent and type-checkable.
 */
export function parseJoinLink(url: string): JoinLinkTarget | null {
  // Accept: beatmatch://join/ABCD12  or  beatmatch://join/ABCD12?pin=1234&username=foo
  const match = /^beatmatch:\/\/join\/([^/?#]+)/i.exec(url);
  if (!match) return null;

  const sessionId = decodeURIComponent(match[1]).trim().toUpperCase();
  // Mirrors SpacesScreen's join-code validation (≥ 4 chars).
  if (sessionId.length < 4) return null;

  let pin: string | undefined;
  let username: string | undefined;
  const queryMatch = /\?([^#]*)/.exec(url);
  if (queryMatch && queryMatch[1]) {
    const params = parseQuery(queryMatch[1]);
    const p = params.get('pin');
    if (p) pin = p;
    const u = params.get('username');
    if (u) username = u;
  }

  return { sessionId, username, pin };
}

function parseQuery(search: string): Map<string, string> {
  const out = new Map<string, string>();
  const body = search.startsWith('?') ? search.slice(1) : search;
  if (!body) return out;
  for (const pair of body.split('&')) {
    if (!pair) continue;
    const eq = pair.indexOf('=');
    const key = decodeURIComponent(eq >= 0 ? pair.slice(0, eq) : pair);
    const val = eq >= 0 ? pair.slice(eq + 1) : '';
    if (key) out.set(key, decodeURIComponent(val));
  }
  return out;
}

/* ---- In-memory bridge between App.tsx (captures links) and SessionProvider (consumes them) ---- */
// `undefined` = not yet read this boot; `null` = no pending link.
let pendingJoinLink: JoinLinkTarget | null | undefined = undefined;

type JoinListener = (target: JoinLinkTarget) => void;
const listeners = new Set<JoinListener>();

/** App.tsx calls this (cold-start) and on every foreground `url` event. */
export function setPendingJoinLink(target: JoinLinkTarget | null): void {
  pendingJoinLink = target;
  if (target) {
    listeners.forEach(cb => cb(target));
  }
}

export function getPendingJoinLink(): JoinLinkTarget | null {
  return pendingJoinLink ?? null;
}

export function clearPendingJoinLink(): void {
  pendingJoinLink = null;
}

/** SessionProvider subscribes so it can act on links captured while it's mounted. */
export function subscribePendingJoin(cb: JoinListener): () => void {
  listeners.add(cb);
  // Catch-up only for a link captured BEFORE this subscription (cold-start
  // pending already stored by App.tsx). Live url events fire cb directly.
  if (pendingJoinLink) cb(pendingJoinLink);
  return () => listeners.delete(cb);
}

/** Capture the URL the app was launched from (cold start via link). */
export async function captureInitialLink(): Promise<JoinLinkTarget | null> {
  let url: string | null = null;
  try {
    url = await Linking.getInitialURL();
  } catch {
    return null;
  }
  if (!url) return null;
  const target = parseJoinLink(url);
  if (target) setPendingJoinLink(target);
  return target ?? null;
}
