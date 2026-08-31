import { apiFetch } from './auth';

export type SparkPhase = 'blindfold' | 'reveal' | 'extension' | 'expired' | 'matched' | 'rejected';

export interface Match {
  userId: string;
  username: string;
  similarity: number;
}

export interface SparkClip {
  videoId: string;
  title: string;
  start: number;
}

export interface SparkUserView {
  id: string;
  username: string;
  vibeDrop: string | null;
  decision: string | null;
}

export interface Spark {
  id: string;
  phase: SparkPhase;
  clip?: SparkClip;
  remainingMs: number;
  you: SparkUserView;
  other?: SparkUserView;
  isMatch?: boolean;
  isRejected?: boolean;
}

export interface QuizAxes {
  axes: string[];
}

export interface QuizShape {
  [axis: string]: number;
}

/** Human-readable labels for the cognitive taste axes (client-side). */
export const QUIZ_LABELS: Record<string, { low: string; high: string }> = {
  lyrical_melodic: { low: 'Lyrical', high: 'Melodic' },
  curator_shuffle: { low: 'Curator', high: 'Shuffle' },
  nostalgic_futuristic: { low: 'Nostalgic', high: 'Futuristic' },
  hifi_lofi: { low: 'Hi-Fi', high: 'Lo-Fi' },
  energy_ambient: { low: 'Energy', high: 'Ambient' },
};

export const VIBE_DROPS = ['fire', 'heart', 'cold', 'skull', 'music', 'star'] as const;
export type VibeDrop = (typeof VIBE_DROPS)[number];

export const fetchQuizAxes = () => apiFetch<QuizAxes>('/api/sparks/quiz');
export const saveQuizScores = (scores: QuizShape) =>
  apiFetch<{ ok: boolean }>('/api/sparks/quiz', { method: 'PUT', body: JSON.stringify({ scores }) });
export const fetchMatches = () => apiFetch<{ matches: Match[] }>('/api/sparks/matches');
export const findMatch = (targetUserId: string) =>
  apiFetch<{ similarity: number; isMutual: boolean }>('/api/sparks/find-match', {
    method: 'POST',
    body: JSON.stringify({ targetUserId }),
  });
export const createSpark = (targetUserId: string) =>
  apiFetch<{ spark: Spark }>('/api/sparks/create', { method: 'POST', body: JSON.stringify({ targetUserId }) });
export const fetchSpark = (id: string) => apiFetch<{ spark: Spark }>(`/api/sparks/${id}`);
export const submitVibe = (id: string, emoji: VibeDrop) =>
  apiFetch<{ spark: Spark }>(`/api/sparks/${id}/vibe`, { method: 'POST', body: JSON.stringify({ emoji }) });
export const submitDecision = (id: string, decision: 'extend' | 'reject') =>
  apiFetch<{ spark: Spark }>(`/api/sparks/${id}/decide`, { method: 'POST', body: JSON.stringify({ decision }) });
