'use strict';

/**
 * Friend System
 *
 * Psychological Hook: Social proof and social comparison are among the strongest
 * drivers of engagement. Friends create accountability, FOMO, and social validation.
 * When users have friends on the platform, retention increases dramatically.
 */

const logger = require('./logger');
const leaderboard = require('./leaderboard');
const achievements = require('./achievements');

// In-memory store: userId -> Set of friend userIds
const friendships = new Map();

// Pending requests: userId -> Set of requester userIds
const pendingRequests = new Map();

/**
 * Send a friend request from senderId to recipientId.
 */
function sendFriendRequest(senderId, recipientId) {
  if (senderId === recipientId) return { error: 'Cannot friend yourself' };

  const senderFriends = friendships.get(senderId) || new Set();
  if (senderFriends.has(recipientId)) return { error: 'Already friends' };

  const recipientFriends = friendships.get(recipientId) || new Set();
  if (recipientFriends.has(senderId)) return { error: 'Already friends' };

  // Check for existing pending request
  const pending = pendingRequests.get(recipientId) || new Set();
  if (pending.has(senderId)) return { error: 'Friend request already sent' };

  // Record pending request
  if (!pendingRequests.has(recipientId)) pendingRequests.set(recipientId, new Set());
  pendingRequests.get(recipientId).add(senderId);

  logger.info('friend request sent', { senderId, recipientId });
  return { success: true, message: 'Friend request sent' };
}

/**
 * Accept a friend request.
 */
async function acceptFriendRequest(userId, requesterId) {
  const pending = pendingRequests.get(userId);
  if (!pending || !pending.has(requesterId)) return { error: 'No pending request' };

  pending.delete(requesterId);

  // Create bidirectional friendship
  if (!friendships.has(userId)) friendships.set(userId, new Set());
  if (!friendships.has(requesterId)) friendships.set(requesterId, new Set());

  friendships.get(userId).add(requesterId);
  friendships.get(requesterId).add(userId);

  logger.info('friend request accepted', { userId, requesterId });

  // Track events
  leaderboard.trackEvent(leaderboard.EVENT_TYPES.FRIEND_ADDED, { userId, friendId: requesterId });
  
  // Unlock achievement
  const unlocked = await achievements.recordProgress(requesterId, 'first_friend');
  
  return { success: true, message: 'Friend request accepted', unlocked };
}

/**
 * Get a user's friends list.
 */
function getFriends(userId) {
  const friends = friendships.get(userId) || new Set();
  return Array.from(friends);
}

/**
 * Get pending friend requests for a user.
 */
function getPendingRequests(userId) {
  const pending = pendingRequests.get(userId) || new Set();
  return Array.from(pending);
}

/**
 * Remove a friendship.
 */
function removeFriend(userId, friendId) {
  const friends = friendships.get(userId);
  if (friends) friends.delete(friendId);

  const otherFriends = friendships.get(friendId);
  if (otherFriends) otherFriends.delete(userId);

  logger.info('friendship removed', { userId, friendId });
  return { success: true };
}

module.exports = {
  sendFriendRequest,
  acceptFriendRequest,
  getFriends,
  getPendingRequests,
  removeFriend,
};
