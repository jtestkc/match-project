'use strict';

const logger = require('./logger');

const events = [];
const MAX_EVENTS = 10000;

const EVENT_TYPES = {
  TRACK_PLAY: 'track_play',
  GOLDEN_HOUR_PASS: 'golden_hour_pass',
  GOLDEN_HOUR_FAIL: 'golden_hour_fail',
  SPARK_MATCH: 'spark_match',
  SONG_DROP_CLAIMED: 'song_drop_claimed',
  INVITE_CLAIMED: 'invite_claimed',
  ACHIEVEMENT_UNLOCKED: 'achievement_unlocked',
  FRIEND_ADDED: 'friend_added',
  DAILY_CHALLENGE_COMPLETED: 'daily_challenge_completed',
  DAILY_STREAK: 'daily_streak',
};

function trackEvent(type, data) {
  if (!Object.values(EVENT_TYPES).includes(type)) return;
  events.push({ type, data: data || {}, timestamp: Date.now() });
  if (events.length > MAX_EVENTS) events.shift();
}

function getLeaderboard({ type, period, limit } = {}) {
  const now = Date.now();
  const periods = { day: 86400000, week: 604800000, month: 2592000000 };
  const cutoff = period && periods[period] ? now - periods[period] : 0;

  let filtered = events;
  if (type) filtered = filtered.filter(e => e.type === type);
  if (cutoff > 0) filtered = filtered.filter(e => e.timestamp >= cutoff);

  const leaderboard = {};

  for (const event of filtered) {
    const key = event.type === EVENT_TYPES.TRACK_PLAY
      ? `track:${event.data.videoId || 'unknown'}`
      : event.type === EVENT_TYPES.SPARK_MATCH
        ? `match:${event.data.userId || 'unknown'}`
        : event.type === EVENT_TYPES.GOLDEN_HOUR_PASS
          ? 'golden_hour'
          : event.type === EVENT_TYPES.INVITE_CLAIMED
            ? `inviter:${event.data.createdBy || 'unknown'}`
            : null;

    if (!key) continue;

    if (!leaderboard[key]) {
      leaderboard[key] = { key, count: 0, label: event.data.label || event.data.videoTitle || key };
    }
    leaderboard[key].count++;
  }

  return Object.values(leaderboard)
    .sort((a, b) => b.count - a.count)
    .slice(0, (limit || 20));
}

module.exports = { trackEvent, getLeaderboard, EVENT_TYPES };
