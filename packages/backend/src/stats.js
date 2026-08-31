'use strict';

/**
 * Pure helpers for computing a user's profile statistics.
 *
 * Kept dependency-free (no DB) so the non-trivial streak math is unit-testable
 * in isolation with vitest, independent of the Postgres connection or fakeDb.
 *
 * Stats surface (mirrors the ProfileScreen stat cards):
 *  - sparks   : number of matches the user is a party to.
 *  - sessions : number of distinct listening sessions the user joined.
 *  - streak   : current consecutive-day streak (UTC) of matches, anchored on
 *               the most recent day the user matched (not strictly "today").
 */

// Convert any Date/string to a UTC 'YYYY-MM-DD' day, or null if invalid.
function toUtcDay(d) {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString().slice(0, 10);
}

// 'YYYY-MM-DD' (UTC) -> previous calendar day (UTC), handling month/year roll.
function prevDay(yyyymmdd) {
  const [y, m, d] = yyyymmdd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

/** Consecutive-day streak ending on the user's most recent match day. */
function computeStreak(matchDates) {
  if (!Array.isArray(matchDates) || matchDates.length === 0) return 0;
  const days = new Set(matchDates.map(toUtcDay).filter(Boolean));
  if (days.size === 0) return 0;
  const sorted = Array.from(days).sort((a, b) => (a < b ? 1 : -1)); // desc
  let current = sorted[0];
  let streak = 0;
  while (days.has(current)) {
    streak++;
    current = prevDay(current);
  }
  return streak;
}

/**
 * @param {object} args
 * @param {number} args.matchesCount
 * @param {number} args.sessionsCount
 * @param {Array<Date|string>} args.matchDates
 * @returns {{sparks:number, sessions:number, streak:number}}
 */
function buildUserStats({ matchesCount, sessionsCount, matchDates }) {
  return {
    sparks: Number(matchesCount) || 0,
    sessions: Number(sessionsCount) || 0,
    streak: computeStreak(matchDates),
  };
}

module.exports = { computeStreak, buildUserStats };
