const ONBOARDING_KEY = 'beat_match_onboarding_seen';

// Lazy-load SecureStore to avoid blocking JS thread during boot
let SecureStore: { getItemAsync: (key: string) => Promise<string | null>; setItemAsync: (key: string, value: string) => Promise<void> } | null = null;
function getSecureStore() {
  if (!SecureStore) {
    try { SecureStore = require('expo-secure-store'); } catch {}
  }
  return SecureStore;
}

// Sentinel: `undefined` = not yet consulted SecureStore (cold), `null` = consulted and absent (not seen), `true` = seen.
let seen: boolean | null | undefined = undefined;

export async function getHasSeenOnboarding(): Promise<boolean> {
  if (seen !== undefined) return seen === true;
  const store = getSecureStore();
  if (!store) { seen = null; return false; }
  try {
    const value = await store.getItemAsync(ONBOARDING_KEY);
    seen = value === 'true' ? true : null;
  } catch {
    seen = null;
  }
  return seen === true;
}

export async function setHasSeenOnboarding(): Promise<void> {
  seen = true;
  const store = getSecureStore();
  if (!store) return;
  try {
    await store.setItemAsync(ONBOARDING_KEY, 'true');
  } catch {}
}