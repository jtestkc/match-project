import { AccessibilityInfo } from 'react-native';

const OVERRIDE_KEY = 'beat_match_reduced_motion';

// Lazy-load SecureStore to avoid blocking JS thread during boot
let SecureStore: { getItemAsync: (key: string) => Promise<string | null>; setItemAsync: (key: string, value: string) => Promise<void>; deleteItemAsync: (key: string) => Promise<void> } | null = null;
function getSecureStore() {
  if (!SecureStore) {
    try { SecureStore = require('expo-secure-store'); } catch {}
  }
  return SecureStore;
}

// `undefined` = not loaded yet (avoid re-reading SecureStore every call);
// `null` = loaded, no override stored (fall back to system preference).
let cachedOverride: boolean | null | undefined = undefined;

/** Persisted user override for reduced motion. `null` = follow system. */
export type ReducedMotionOverride = boolean | null;

export async function getReducedMotionOverride(): Promise<ReducedMotionOverride> {
  if (cachedOverride !== undefined) return cachedOverride;
  const store = getSecureStore();
  if (!store) {
    cachedOverride = null;
    return null;
  }
  try {
    const raw = await store.getItemAsync(OVERRIDE_KEY);
    cachedOverride = raw === null ? null : raw === '1';
  } catch {
    cachedOverride = null;
  }
  return cachedOverride;
}

export async function setReducedMotionOverride(value: ReducedMotionOverride): Promise<void> {
  cachedOverride = value;
  const store = getSecureStore();
  if (!store) return;
  try {
    if (value === null) {
      await store.deleteItemAsync(OVERRIDE_KEY);
    } else {
      await store.setItemAsync(OVERRIDE_KEY, value ? '1' : '0');
    }
  } catch {
    /* best-effort: in-memory cache is already updated */
  }
}

export function getSystemReducedMotion(): Promise<boolean> {
  return AccessibilityInfo.isReduceMotionEnabled();
}
