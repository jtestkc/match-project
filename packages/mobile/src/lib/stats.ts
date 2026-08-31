import { apiFetch } from './auth';

export interface UserStats {
  sparks: number;
  sessions: number;
  streak: number;
}

/** Logged duration stats for the authenticated user; never throws (returns zeros). */
export async function fetchUserStats(): Promise<UserStats> {
  try {
    const data = await apiFetch<{ stats: UserStats }>('/api/users/me/stats');
    return data?.stats ?? { sparks: 0, sessions: 0, streak: 0 };
  } catch {
    return { sparks: 0, sessions: 0, streak: 0 };
  }
}
