import { apiFetch, ApiError } from './auth';

/** Maximum Vibe Energy a user can hold. */
export const MAX_ENERGY = 100;

/** Energy cost to drop a song. */
export const DROP_SONG_COST = 10;

/** Dark Psychology Constants */
export const ENERGY_DECAY_ENABLED = true;
export const DECAY_THRESHOLD_HOURS = 24;
export const DECAY_RATE_PER_HOUR = 2;
export const STREAK_BONUS_THRESHOLD = 3;
export const STREAK_BONUS_ENERGY = 5;

export interface EnergyState {
  energy: number;
  maxEnergy: number;
  lastRecharge: number;
  isFull: boolean;
  remainingMs: number;
  fraction: number;
  decayNotice?: string | null;
  inactivityHoursRemaining?: number | null;
}

export interface StreakData {
  consecutiveDays: number;
  streakBonus: number;
  milestoneMessage: string | null;
  threshold: number;
  bonusAmount: number;
}

/**
 * Fetch the authenticated user's current Vibe Energy state.
 * Returns a safe default (full energy) on any error so the UI
 * never blocks the user from dropping a song due to a transient issue.
 */
export async function fetchEnergy(): Promise<EnergyState> {
  try {
    const data = await apiFetch<{ energy: EnergyState }>('/api/energy');
    return data?.energy ?? {
      energy: MAX_ENERGY,
      maxEnergy: MAX_ENERGY,
      lastRecharge: Date.now(),
      isFull: true,
      remainingMs: 0,
      fraction: 1,
    };
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
      // Auth issue — caller should handle sign-out
      throw e;
    }
    return {
      energy: MAX_ENERGY,
      maxEnergy: MAX_ENERGY,
      lastRecharge: Date.now(),
      isFull: true,
      remainingMs: 0,
      fraction: 1,
    };
  }
}

/**
 * Fetch the user's streak data for the addiction loop hooks
 */
export async function fetchStreakData(): Promise<StreakData | null> {
  try {
    const data = await apiFetch<{ streak: StreakData }>('/api/energy/streak');
    return data?.streak ?? null;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
      throw e;
    }
    return null;
  }
}

/**
 * Check if the user is at risk of energy decay for notification purposes
 */
export function isInactivityWarningState(state: EnergyState): boolean {
  if (!ENERGY_DECAY_ENABLED) return false;
  if (state.energy <= 0) return false;
  return (state.inactivityHoursRemaining ?? 0) < 12;
}

/**
 * Check if the user is experiencing energy decay for notification purposes
 */
export function isEnergyDecayed(state: EnergyState): boolean {
  if (!ENERGY_DECAY_ENABLED) return false;
  return state.decayNotice?.includes('Inactive too long') ?? false;
}

export interface DropSongResult {
  token: string;
  videoId: string;
  title: string;
  message: string | null;
  fromUser: string;
}

export interface DropSongResponse {
  drop: DropSongResult;
}

export interface EnergyError {
  error: string;
  energy: number;
  cost: number;
}

/**
 * Spend Vibe Energy to drop a song.  Throws an ApiError with a `.status`
 * of 402 (Payment Required) when the user lacks sufficient energy —
 * the caller should surface `result.error` as a UI message.
 */
export async function dropSong(videoId: string, title: string, message?: string): Promise<DropSongResponse> {
  return apiFetch<DropSongResponse>('/api/energy/drop-song', {
    method: 'POST',
    body: JSON.stringify({ videoId, title, message }),
  });
}
