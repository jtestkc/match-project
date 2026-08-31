'use strict';

const cognitive = require('./cognitive');

const SIMILARITY_THRESHOLD = 0.75;
const DIVERGENCE_THRESHOLD = 0.5;

function euclideanDistance(a, b) {
  let sum = 0;
  for (const axis of cognitive.AXES) {
    const diff = (a.scores[axis] || 0) - (b.scores[axis] || 0);
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

function similarityScore(a, b) {
  const dist = euclideanDistance(a, b);
  const maxDist = Math.sqrt(cognitive.AXES.length * 4);
  return 1 - (dist / maxDist);
}

function findMatches(userId, limit = 10) {
  const userProfile = cognitive.getProfileByUserId(userId);
  if (!userProfile) return [];

  const all = cognitive.getAllProfiles();
  const scored = [];

  for (const profile of all) {
    if (profile.userId === userId) continue;

    const similarity = similarityScore(userProfile, profile);
    if (similarity < SIMILARITY_THRESHOLD) continue;

    const divergence = 1 - similarity;
    scored.push({
      userId: profile.userId,
      username: profile.username,
      similarity: Math.round(similarity * 1000) / 1000,
      divergence: Math.round(divergence * 1000) / 1000,
      isStrongMatch: divergence >= DIVERGENCE_THRESHOLD,
    });
  }

  scored.sort((a, b) => b.similarity - a.similarity);
  return scored.slice(0, limit);
}

function mutualMatch(userAId, userBId) {
  const matchesA = findMatches(userAId, 50);
  const matchesB = findMatches(userBId, 50);
  const aSet = new Set(matchesA.map(m => m.userId));
  const bSet = new Set(matchesB.map(m => m.userId));
  return aSet.has(userBId) && bSet.has(userAId);
}

module.exports = {
  similarityScore,
  findMatches,
  mutualMatch,
  SIMILARITY_THRESHOLD,
  DIVERGENCE_THRESHOLD,
};
