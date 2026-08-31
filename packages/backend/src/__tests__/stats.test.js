'use strict';

const { computeStreak, buildUserStats } = require('../stats');

// Build an ISO datetime `dayOffset` days ago (UTC) at 12:00Z.
function dayAgo(n) {
  return new Date(Date.now() - n * 86400000).toISOString().replace(/T.*/, 'T12:00:00Z');
}

describe('computeStreak', () => {
  it('returns 0 for empty input', () => {
    expect(computeStreak([])).toBe(0);
    expect(computeStreak(null)).toBe(0);
    expect(computeStreak(undefined)).toBe(0);
  });

  it('returns 0 for all-invalid dates', () => {
    expect(computeStreak(['not-a-date', 'also-not'])).toBe(0);
  });

  it('counts a single day as a streak of 1', () => {
    expect(computeStreak([dayAgo(0)])).toBe(1);
  });

  it('counts consecutive days ending on the most recent match day', () => {
    // today, yesterday, day before -> 3
    expect(computeStreak([dayAgo(0), dayAgo(1), dayAgo(2)])).toBe(3);
  });

  it('stops the streak at the first gap', () => {
    // today + day-before-yesterday (no yesterday) -> streak is 1
    expect(computeStreak([dayAgo(0), dayAgo(2)])).toBe(1);
  });

  it('dedupes multiple matches on the same day', () => {
    // 3 matches today -> still streak 1
    expect(computeStreak([dayAgo(0), dayAgo(0), dayAgo(0)])).toBe(1);
  });

  it('anchors on the most recent match day, not strictly today', () => {
    // most recent match is 3 days ago (-> streak 3), nothing since
    expect(computeStreak([dayAgo(3), dayAgo(2), dayAgo(1)])).toBe(3);
  });

  it('accepts Date objects and strings interchangeably', () => {
    expect(computeStreak([new Date(dayAgo(0)), dayAgo(1)])).toBe(2);
  });
});

describe('buildUserStats', () => {
  it('builds the expected shape with computed streak', () => {
    const stats = buildUserStats({
      matchesCount: 12,
      sessionsCount: 5,
      matchDates: [dayAgo(0), dayAgo(1)],
    });
    expect(stats).toEqual({ sparks: 12, sessions: 5, streak: 2 });
  });

  it('treats non-numeric counts as 0', () => {
    const stats = buildUserStats({ matchesCount: undefined, sessionsCount: null, matchDates: [] });
    expect(stats).toEqual({ sparks: 0, sessions: 0, streak: 0 });
  });
});
