'use strict';

/**
 * Achievement System
 *
 * Psychological Hook: Achievements provide variable-reward dopamine hits and
 * leverage completion bias (Zeigarnik effect) to drive continued engagement.
 * Each achievement is designed to guide users toward high-value behaviors:
 *  - Onboarding completion (activation)
 *  - Session creation/joining (core loop)
 *  - Sparks matches (social engagement)
 *  - Streak maintenance (habit formation)
 *  - Social actions (friendship building)
 */

const logger = require('./logger');
const leaderboard = require('./leaderboard');

const achievements = new Map(); // userId -> Set of unlocked achievementIds

const ACHIEVEMENTS = [
  {
    id: 'first_session',
    title: 'First Session',
    description: 'Create your first listening session',
    icon: '🎧',
    xp: 50,
    category: 'onboarding',
  },
  {
    id: 'first_spark',
    title: 'First Spark',
    description: 'Send your first vibe drop in a Spark match',
    icon: '✨',
    xp: 75,
    category: 'engagement',
  },
  {
    id: 'spark_match',
    title: 'Spark Match',
    description: 'Get your first mutual Spark match',
    icon: '💖',
    xp: 150,
    category: 'engagement',
  },
  {
    id: 'five_sessions',
    title: 'Social Butterfly',
    description: 'Join 5 listening sessions',
    icon: '🦋',
    xp: 100,
    category: 'engagement',
  },
  {
    id: 'three_day_streak',
    title: 'Trifecta',
    description: 'Maintain a 3-day login streak',
    icon: '🔥',
    xp: 100,
    category: 'retention',
  },
  {
    id: 'seven_day_streak',
    title: 'Enthusiast',
    description: 'Maintain a 7-day login streak',
    icon: '⚡',
    xp: 250,
    category: 'retention',
  },
  {
    id: 'first_friend',
    title: 'Friend Finder',
    description: 'Add your first friend',
    icon: '🤝',
    xp: 50,
    category: 'social',
  },
  {
    id: 'first_song_drop',
    title: 'DJ Drop',
    description: 'Drop your first song for the community',
    icon: '🎵',
    xp: 75,
    category: 'engagement',
  },
  {
    id: 'golden_hour_participant',
    title: 'Night Owl',
    description: 'Participate in a Golden Hour session',
    icon: '🌙',
    xp: 100,
    category: 'engagement',
  },
  {
    id: 'golden_hour_pass',
    title: 'Early Bird',
    description: 'Pass the Golden Hour challenge',
    icon: '🌅',
    xp: 200,
    category: 'engagement',
  },
  {
    id: 'taste_maker',
    title: 'Taste Maker',
    description: 'Complete the cognitive quiz',
    icon: '🎼',
    xp: 50,
    category: 'onboarding',
  },
  {
    id: 'socializer',
    title: 'Socializer',
    description: 'Send 50 chat messages in sessions',
    icon: '💬',
    xp: 150,
    category: 'engagement',
  },
  {
    id: 'host_pro',
    title: 'Host Pro',
    description: 'Host 10 sessions',
    icon: '🎙️',
    xp: 200,
    category: 'engagement',
  },
  {
    id: 'explorer',
    title: 'Explorer',
    description: 'Search for 20 unique tracks',
    icon: '🔍',
    xp: 100,
    category: 'engagement',
  },
  {
    id: 'legend_status',
    title: 'Legend Status',
    description: 'Earn 5 achievements',
    icon: '👑',
    xp: 500,
    category: 'milestone',
  },
];

// Progress tracking: userId -> { achievementId -> count }
const progress = new Map();

/**
 * Get all achievements with unlocked status for a user.
 */
function getUserAchievements(userId) {
  const unlocked = achievements.get(userId) || new Set();
  return ACHIEVEMENTS.map(a => ({ ...a, unlocked: unlocked.has(a.id) }));
}

/**
 * Record progress toward an achievement and unlock if threshold is met.
 * Supports incremental achievements (e.g., "join 5 sessions").
 */
async function recordProgress(userId, achievementId, increment = 1) {
  const achievement = ACHIEVEMENTS.find(a => a.id === achievementId);
  if (!achievement) return null;

  const unlocked = achievements.get(userId) || new Set();
  if (unlocked.has(achievementId)) return null; // Already unlocked

  // Track progress
  if (!progress.has(userId)) progress.set(userId, {});
  const userProgress = progress.get(userId);
  userProgress[achievementId] = (userProgress[achievementId] || 0) + increment;

  // Check if threshold reached (thresholds are defined per-achievement)
  const thresholds = {
    first_session: 1,
    first_spark: 1,
    spark_match: 1,
    five_sessions: 5,
    three_day_streak: 3,
    seven_day_streak: 7,
    first_friend: 1,
    first_song_drop: 1,
    golden_hour_participant: 1,
    golden_hour_pass: 1,
    taste_maker: 1,
    socializer: 50,
    host_pro: 10,
    explorer: 20,
  };

  const threshold = thresholds[achievementId] || 1;
  if (userProgress[achievementId] >= threshold) {
    unlocked.add(achievementId);
    achievements.set(userId, unlocked);
    logger.info('achievement unlocked', { userId, achievementId });
    
    leaderboard.trackEvent(leaderboard.EVENT_TYPES.ACHIEVEMENT_UNLOCKED, { userId, achievementId });
    
    // Check for meta-achievement (legend_status)
    const unlockCount = unlocked.size;
    if (unlockCount >= 5 && !unlocked.has('legend_status')) {
      unlocked.add('legend_status');
      achievements.set(userId, unlocked);
      logger.info('meta achievement unlocked', { userId, achievementId: 'legend_status' });
      
      return [
        { ...achievement, unlocked: true },
        { ...ACHIEVEMENTS.find(a => a.id === 'legend_status'), unlocked: true },
      ];
    }

    return [{ ...achievement, unlocked: true }];
  }

  return null;
}

/**
 * Check if user has unlocked a specific achievement.
 */
function hasAchieved(userId, achievementId) {
  const unlocked = achievements.get(userId);
  return unlocked ? unlocked.has(achievementId) : false;
}

/**
 * Get count of unlocked achievements for a user.
 */
function getAchievementCount(userId) {
  const unlocked = achievements.get(userId);
  return unlocked ? unlocked.size : 0;
}

module.exports = {
  ACHIEVEMENTS,
  getUserAchievements,
  recordProgress,
  hasAchieved,
  getAchievementCount,
};
