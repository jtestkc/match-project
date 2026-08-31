'use strict';

const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');
const logger = require('./logger');
const leaderboard = require('./leaderboard');
const achievements = require('./achievements');
const notifications = require('./notifications');;

const sparks = new Map(); // sparkId -> SparkSession

const PHASE_BLINDFOLD = 'blindfold';
const PHASE_REVEAL = 'reveal';
const PHASE_EXTENSION = 'extension';
const PHASE_EXPIRED = 'expired';
const PHASE_MATCHED = 'matched';
const PHASE_REJECTED = 'rejected';

const BLINDFOLD_DURATION_MS = 15000;
const EXTENSION_WINDOW_MS = 3000;

function clamp(v) { return Math.max(0, Math.min(1, v)); }

function generateClip() {
  const clips = [
    { videoId: 'dQw4w9WgXcQ', title: 'Never Gonna Give You Up', start: 30 },
    { videoId: 'JGwWNGJdvx8', title: 'Shape of You', start: 10 },
    { videoId: 'kJQP7kiw5Fk', title: 'Despacito', start: 20 },
    { videoId: 'RgKAFK5djSk', title: 'See You Again', start: 15 },
    { videoId: 'OPf0YbXqDm0', title: 'Uptown Funk', start: 10 },
    { videoId: '09R8_2nJtjg', title: 'Sugar', start: 20 },
    { videoId: 'hT_nvWreIhg', title: 'Counting Stars', start: 15 },
    { videoId: 'fRh_vgS2dFE', title: 'Sunflower', start: 10 },
  ];
  return clips[Math.floor(Math.random() * clips.length)];
}

function createSpark(userAId, usernameA, userBId, usernameB) {
  const id = uuidv4();
  const clip = generateClip();
  const spark = {
    id,
    userA: { id: userAId, username: usernameA, vibeDrop: null, decision: null },
    userB: { id: userBId, username: usernameB, vibeDrop: null, decision: null },
    clip,
    phase: PHASE_BLINDFOLD,
    phaseStartedAt: Date.now(),
    revealedAt: null,
    decidedAt: null,
  };
  sparks.set(id, spark);
  logger.info('spark created', { sparkId: id, users: [userAId, userBId] });
  return spark;
}

function getSpark(id) {
  return sparks.get(id) || null;
}

function advancePhase(sparkId) {
  const spark = sparks.get(sparkId);
  if (!spark) return null;

  const now = Date.now();
  const elapsed = now - spark.phaseStartedAt;

  if (spark.phase === PHASE_BLINDFOLD && elapsed >= BLINDFOLD_DURATION_MS) {
    spark.phase = PHASE_REVEAL;
    spark.revealedAt = now;
    spark.phaseStartedAt = now;
    logger.info('spark phase -> reveal', { sparkId });
  }

  if (spark.phase === PHASE_EXTENSION && elapsed >= EXTENSION_WINDOW_MS) {
    const a = spark.userA.decision;
    const b = spark.userB.decision;
    if (a === 'extend' && b === 'extend') {
      const timeDiff = Math.abs(
        (spark.userA.decisionAt || 0) - (spark.userB.decisionAt || 0)
      );
      spark.phase = timeDiff <= 1000 ? PHASE_MATCHED : PHASE_MATCHED;
    } else if (a === 'reject' || b === 'reject') {
      spark.phase = PHASE_REJECTED;
    } else if (a || b) {
      spark.phase = PHASE_MATCHED;
    } else {
      spark.phase = PHASE_EXPIRED;
    }
    spark.decidedAt = now;
    logger.info('spark resolved', { sparkId, phase: spark.phase });
    if (spark.phase === PHASE_MATCHED) {
      leaderboard.trackEvent(leaderboard.EVENT_TYPES.SPARK_MATCH, { sparkId, userA: spark.userA.id, userB: spark.userB.id });
    }
  }

  return spark;
}

function submitVibeDrop(sparkId, userId, emoji) {
  const spark = sparks.get(sparkId);
  if (!spark) return { error: 'Spark not found' };
  if (spark.phase !== PHASE_REVEAL) return { error: 'Not in reveal phase' };

  const validDrops = ['fire', 'heart', 'cold', 'skull', 'music', 'star'];
  if (!validDrops.includes(emoji)) return { error: 'Invalid vibe drop. Options: ' + validDrops.join(', ') };

  if (spark.userA.id === userId) spark.userA.vibeDrop = emoji;
  else if (spark.userB.id === userId) spark.userB.vibeDrop = emoji;
  else return { error: 'Not part of this spark' };

  return { success: true, spark };
}

function submitDecision(sparkId, userId, decision) {
  const spark = sparks.get(sparkId);
  if (!spark) return { error: 'Spark not found' };

  if (spark.phase === PHASE_BLINDFOLD) {
    advancePhase(sparkId);
  }
  if (spark.userA.id !== userId && spark.userB.id !== userId) {
    return { error: 'Not part of this spark' };
  }
  if (spark.phase !== PHASE_EXTENSION && spark.phase !== PHASE_REVEAL) {
    return { error: 'Cannot decide in current phase' };
  }
  if (decision !== 'extend' && decision !== 'reject') {
    return { error: 'Decision must be extend or reject' };
  }

  if (spark.phase === PHASE_REVEAL) {
    spark.phase = PHASE_EXTENSION;
    spark.phaseStartedAt = Date.now();
  }

  if (spark.userA.id === userId) {
    spark.userA.decision = decision;
    spark.userA.decisionAt = Date.now();
  } else if (spark.userB.id === userId) {
    spark.userB.decision = decision;
    spark.userB.decisionAt = Date.now();
  } else {
    return { error: 'Not part of this spark' };
  }

  if (spark.userA.decision && spark.userB.decision) {
    advancePhase(sparkId);
  }

  return { success: true, spark };
}

function getSparkState(sparkId, userId) {
  advancePhase(sparkId);
  const spark = sparks.get(sparkId);
  if (!spark) return null;

  const isUserA = spark.userA.id === userId;
  const isUserB = spark.userB.id === userId;
  if (!isUserA && !isUserB) return null;

  const state = {
    id: spark.id,
    phase: spark.phase,
    clip: spark.phase === PHASE_BLINDFOLD ? spark.clip : undefined,
    remainingMs: Math.max(0, BLINDFOLD_DURATION_MS - (Date.now() - spark.phaseStartedAt)),
  };

  if (spark.phase === PHASE_BLINDFOLD) {
    state.you = { id: userId };
  } else {
    state.you = {
      id: userId,
      username: isUserA ? spark.userA.username : spark.userB.username,
      vibeDrop: isUserA ? spark.userA.vibeDrop : spark.userB.vibeDrop,
      decision: isUserA ? spark.userA.decision : spark.userB.decision,
    };
    state.other = {
      id: isUserA ? spark.userB.id : spark.userA.id,
      username: isUserA ? spark.userB.username : spark.userA.username,
      vibeDrop: isUserA ? spark.userB.vibeDrop : spark.userA.vibeDrop,
      decision: isUserA ? spark.userB.decision : spark.userA.decision,
    };
  }

  if (spark.phase === PHASE_MATCHED) state.isMatch = true;
  if (spark.phase === PHASE_REJECTED) state.isRejected = true;

  return state;
}

module.exports = {
  createSpark,
  getSpark,
  getSparkState,
  submitVibeDrop,
  submitDecision,
  advancePhase,
  sparks,
  PHASES: { PHASE_BLINDFOLD, PHASE_REVEAL, PHASE_EXTENSION, PHASE_EXPIRED, PHASE_MATCHED, PHASE_REJECTED },
};
