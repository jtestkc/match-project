'use strict';

/**
 * Notification System
 *
 * Psychological Hook: Notifications leverage intermittent variable rewards,
 * a principle from behavioral psychology that creates strong engagement patterns.
 * When users receive unpredictable notifications about matches, energy recovery,
 * or friend activity, they check the app more frequently.
 */

const logger = require('./logger');

const NOTIFICATION_TYPES = {
  SPARK_MATCH: 'spark_match',
  FRIEND_REQUEST: 'friend_request',
  FRIEND_ACCEPTED: 'friend_accepted',
  ENERGY_RECOVERED: 'energy_recovered',
  DAILY_CHALLENGE: 'daily_challenge',
  SESSION_INVITE: 'session_invite',
  NEW_MESSAGE: 'new_message',
  ACHIEVEMENT_UNLOCKED: 'achievement_unlocked',
  GOLDEN_HOUR: 'golden_hour',
  SONG_DROP_CLAIMED: 'song_drop_claimed',
};

// In-memory notification storage: userId -> Array of notifications
const notifications = new Map();

// User push subscription endpoints: userId -> { endpoint, keys }
const pushSubscriptions = new Map();

/**
 * Create a notification for a user.
 */
function createNotification(userId, type, title, body, data = {}) {
  const notification = {
    id: Date.now().toString() + Math.random().toString(36).slice(2, 9),
    type,
    title,
    body,
    data,
    read: false,
    createdAt: Date.now(),
  };
  
  if (!notifications.has(userId)) {
    notifications.set(userId, []);
  }
  
  notifications.get(userId).unshift(notification);
  
  // Keep only last 100 notifications per user
  const userNotifications = notifications.get(userId);
  if (userNotifications.length > 100) {
    notifications.set(userId, userNotifications.slice(0, 100));
  }
  
  logger.info('notification created', { userId, type, title });
  
  // In a real implementation, this would send a push notification
  return notification;
}

/**
 * Get notifications for a user.
 */
function getNotifications(userId, { unreadOnly = false, limit = 50 } = {}) {
  const userNotifications = notifications.get(userId) || [];
  let filtered = userNotifications;
  
  if (unreadOnly) {
    filtered = filtered.filter(n => !n.read);
  }
  
  return filtered.slice(0, limit);
}

/**
 * Mark notifications as read.
 */
function markAsRead(userId, notificationIds = null) {
  const userNotifications = notifications.get(userId);
  if (!userNotifications) return;
  
  if (notificationIds) {
    for (const id of notificationIds) {
      const n = userNotifications.find(n => n.id === id);
      if (n) n.read = true;
    }
  } else {
    for (const n of userNotifications) {
      n.read = true;
    }
  }
}

/**
 * Register a push notification subscription for a user.
 */
function registerPushSubscription(userId, subscription) {
  pushSubscriptions.set(userId, subscription);
  logger.info('push subscription registered', { userId });
}

/**
 * Create a notification for when a Spark match occurs.
 * Uses scarcity psychology: the match opportunity expires.
 */
function notifySparkMatch(userId, matchUsername, sparkId) {
  return createNotification(userId, NOTIFICATION_TYPES.SPARK_MATCH, 'New Spark Match! ✨', 
    `${matchUsername} is a mutual match! Tap to view your spark before it expires.`,
    { sparkId, matchUsername });
}

/**
 * Notify user when they receive a friend request.
 */
function notifyFriendRequest(userId, requesterUsername) {
  return createNotification(userId, NOTIFICATION_TYPES.FRIEND_REQUEST, 'New Friend Request 🤝',
    `${requesterUsername} wants to connect with you`,
    { requesterUsername });
}

/**
 * Notify user when their friend request is accepted.
 */
function notifyFriendAccepted(userId, friendUsername) {
  return createNotification(userId, NOTIFICATION_TYPES.FRIEND_ACCEPTED, 'New Connection! 🤝',
    `${friendUsername} accepted your friend request`,
    { friendUsername });
}

/**
 * Notify user when energy is recovered.
 * Uses progress psychology: people are motivated by seeing progress bars fill.
 */
function notifyEnergyRecovered(userId, energyAmount) {
  return createNotification(userId, NOTIFICATION_TYPES.ENERGY_RECOVERED, 'Energy Recovered ⚡',
    `You've recovered ${energyAmount} Vibe Energy. Ready for another drop!`,
    { energyAmount });
}

/**
 * Notify user about daily challenges.
 */
function notifyDailyChallenge(userId) {
  return createNotification(userId, NOTIFICATION_TYPES.DAILY_CHALLENGE, 'New Daily Challenges! 🎯',
    'Complete challenges to earn XP and bonuses. Streak ends in 23h!',
    { timeLeft: '23h' });
}

/**
 * Notify user about an incoming session invite.
 */
function notifySessionInvite(userId, inviterUsername, sessionId) {
  return createNotification(userId, NOTIFICATION_TYPES.SESSION_INVITE, 'Session Invite 🎧',
    `${inviterUsername} invited you to a listening session`,
    { sessionId, inviterUsername });
}

/**
 * Notify user about a new message from a matched partner.
 */
function notifyNewMessage(userId, senderUsername, message) {
  return createNotification(userId, NOTIFICATION_TYPES.NEW_MESSAGE, 'New Message 💬',
    `${senderUsername}: ${message.slice(0, 50)}${message.length > 50 ? '...' : ''}`,
    { senderUsername });
}

/**
 * Notify user about an achievement unlock.
 */
function notifyAchievement(userId, achievementTitle, achievementIcon) {
  return createNotification(userId, NOTIFICATION_TYPES.ACHIEVEMENT_UNLOCKED, 'Achievement Unlocked! 🏆',
    `${achievementIcon} ${achievementTitle}`,
    { achievementTitle });
}

/**
 * Notify about Golden Hour event.
 */
function notifyGoldenHour(userId) {
  return createNotification(userId, NOTIFICATION_TYPES.GOLDEN_HOUR, 'Golden Hour Starts Soon! 🌙',
    'Gather your friends for a special late-night listening session.',
    {});
}

module.exports = {
  NOTIFICATION_TYPES,
  createNotification,
  getNotifications,
  markAsRead,
  registerPushSubscription,
  notifySparkMatch,
  notifyFriendRequest,
  notifyFriendAccepted,
  notifyEnergyRecovered,
  notifyDailyChallenge,
  notifySessionInvite,
  notifyNewMessage,
  notifyAchievement,
  notifyGoldenHour,
};
