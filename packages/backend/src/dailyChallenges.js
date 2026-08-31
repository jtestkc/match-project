'use strict';

/**
 * Daily Challenges System
 *
 * Psychological Hook: Daily challenges leverage the Zeigarnik effect and
 * completion bias. By presenting a finite set of achievable goals each day,
 * we create a sense of urgency and accomplishment that drives daily retention.
 * Streak mechanics further amplify with loss aversion - users don't want to
 * lose their streak progress.
 */

const logger = require('./logger');
const leaderboard = require('./leaderboard');
const energy = require('./energy');

// Define daily challenge templates
const CHALLENGE_TEMPLATES = [
  {
    id: 'daily_session',
    title: 'Join a Session',
    description: 'Join a listening session with friends',
    icon: '🎧',
    xp: 50,
    criteria: { type: 'session_join', count: 1 },
  },
  {
    id: 'daily_track_search',
    title: 'Find New Music',
    description: 'Search for tracks in the music library',
    icon: '🔍',
    xp: 30,
    criteria: { type: 'track_search', count: 3 },
  },
  {
    id: 'daily_chat',
    title: 'Say Hello',
    description: 'Send 5 messages in a session chat',
    icon: '💬',
    xp: 40,
    criteria: { type: 'chat_message', count: 5 },
  },
  {
    id: 'daily_profile_view',
    title: 'Explore Profiles',
    description: 'View 3 different Spark matches',
    icon: '👥',
    xp: 30,
    criteria: { type: 'profile_view', count: 3 },
  },
  {
    id: 'daily_energy_use',
    title: 'Use Your Energy',
    description: 'Spend Vibe Energy on a song drop',
    icon: '⚡',
    xp: 60,
    criteria: { type: 'energy_spend', count: 1 },
  },
  {
    id: 'daily_streak_check',
    title: 'Daily Check-in',
    description: 'Log in and check your Vibe Energy',
    icon: '📅',
    xp: 20,
    criteria: { type: 'daily_login', count: 1 },
  },
];

// Active challenges: userId -> { date, challenges: [{id, progress, completed}] }
const activeChallenges = new Map();

// User streak data for challenges
const challengeStreaks = new Map();

const CHALLENGE_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Get today's date string (YYYY-MM-DD) for challenge rotation
 */
function getTodayString() {
  return new Date().toISOString().split('T')[0];
}

/**
 * Generate today's challenges for a user (deterministic based on date + userId hash)
 */
function generateTodaysChallenges(userId) {
  const today = getTodayString();
  const hash = hashCode(userId + today);
  
  // Pick 3 challenges for today
  const selected = [];
  const usedIndices = new Set();
  
  for (let i = 0; i < 3; i++) {
    let idx;
    do {
      idx = Math.abs((hash + i * 7) % CHALLENGE_TEMPLATES.length);
    } while (usedIndices.has(idx));
    usedIndices.add(idx);
    selected.push({ ...CHALLENGE_TEMPLATES[idx] });
  }
  
  return selected.map(c => ({
    id: c.id,
    title: c.title,
    description: c.description,
    icon: c.icon,
    xp: c.xp,
    criteria: c.criteria,
    progress: 0,
    completed: false,
  }));
}

function hashCode(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return hash;
}

/**
 * Get or create today's challenges for a user.
 */
function getTodaysChallenges(userId) {
  const today = getTodayString();
  const existing = activeChallenges.get(userId);
  
  if (existing && existing.date === today) {
    return existing.challenges;
  }
  
  // New day - generate fresh challenges
  const challenges = generateTodaysChallenges(userId);
  activeChallenges.set(userId, { date: today, challenges });
  return challenges;
}

/**
 * Record progress on a daily challenge.
 */
async function recordChallengeProgress(userId, criteriaType) {
  const today = getTodayString();
  const existing = activeChallenges.get(userId);
  
  if (!existing || existing.date !== today) {
    return { message: 'No active challenges' };
  }
  
  const challenges = existing.challenges;
  let completedAny = false;
  const newlyCompleted = [];
  
  for (const challenge of challenges) {
    if (challenge.completed) continue;
    if (challenge.criteria.type === criteriaType) {
      challenge.progress += 1;
      if (challenge.progress >= challenge.criteria.count) {
        challenge.completed = true;
        completedAny = true;
        newlyCompleted.push(challenge);
        
        // Award XP
        leaderboard.trackEvent(leaderboard.EVENT_TYPES.DAILY_CHALLENGE_COMPLETED, {
          userId,
          challengeId: challenge.id,
          xp: challenge.xp,
        });
        
        // Award energy bonus
        await energy.grantEnergy(userId, Math.min(20, Math.floor(challenge.xp / 3)));
        
        logger.info('daily challenge completed', { userId, challengeId: challenge.id });
      }
    }
  }
  
  if (completedAny) {
    return { completed: true, challenges: newlyCompleted };
  }
  
  return { challenges };
}

/**
 * Get user's daily challenge streak.
 */
function getChallengeStreak(userId) {
  return challengeStreaks.get(userId) || 0;
}

/**
 * Add a day to the user's challenge streak.
 */
function incrementChallengeStreak(userId) {
  const current = challengeStreaks.get(userId) || 0;
  challengeStreaks.set(userId, current + 1);
  return current + 1;
}

/**
 * Reset streak if user missed a day.
 */
function checkChallengeStreak(userId) {
  const today = getTodayString();
  const existing = activeChallenges.get(userId);
  
  if (existing && existing.date !== today) {
    // User didn't complete at least one challenge yesterday
    challengeStreaks.set(userId, 0);
  }
}

module.exports = {
  getTodaysChallenges,
  recordChallengeProgress,
  getChallengeStreak,
  incrementChallengeStreak,
  checkChallengeStreak,
  CHALLENGE_TEMPLATES,
};
