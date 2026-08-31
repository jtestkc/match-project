'use strict';

const { v4: uuidv4 } = require('uuid');
const logger = require('./logger');
const leaderboard = require('./leaderboard');

const VOTE_PASS_THRESHOLD = 0.5;
const LISTEN_DURATION_MS = 5 * 60 * 1000;
const CHECK_INTERVAL_MS = 60 * 1000;

let currentSession = null;
let timer = null;

function pickUsers(activeSessions) {
  const allUsers = [];
  for (const session of activeSessions.values()) {
    for (const [clientId, client] of session.clients) {
      allUsers.push({ clientId, username: client.username, sessionId: session.id });
    }
  }
  if (allUsers.length < 3) return [];
  const shuffled = [...allUsers].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 3);
}

function createGoldenHour(pool) {
  const id = uuidv4();
  const clip = { videoId: 'dQw4w9WgXcQ', title: 'Never Gonna Give You Up', start: 0 };
  currentSession = {
    id,
    phase: 'listening',
    participants: pool.map(u => ({ ...u, voted: false, vote: null })),
    clip,
    startedAt: Date.now(),
    passed: null,
    passVotes: 0,
    failVotes: 0,
  };
  logger.info('golden hour started', { sessionId: id, participants: pool.length });
  return currentSession;
}

function tick() {
  if (!currentSession) return;

  const elapsed = Date.now() - currentSession.startedAt;

  if (currentSession.phase === 'listening' && elapsed >= LISTEN_DURATION_MS) {
    currentSession.phase = 'voting';
    currentSession.startedAt = Date.now();
    logger.info('golden hour phase -> voting', { sessionId: currentSession.id });
  }

  if (currentSession.phase === 'voting') {
    const totalVotes = currentSession.passVotes + currentSession.failVotes;
    const totalParticipants = currentSession.participants.length;
    if (totalVotes >= totalParticipants) {
      const passRatio = currentSession.passVotes / totalVotes;
      currentSession.passed = passRatio >= VOTE_PASS_THRESHOLD;
      currentSession.phase = currentSession.passed ? 'passed' : 'failed';
      logger.info('golden hour resolved', { sessionId: currentSession.id, passed: currentSession.passed });
      leaderboard.trackEvent(
        currentSession.passed ? leaderboard.EVENT_TYPES.GOLDEN_HOUR_PASS : leaderboard.EVENT_TYPES.GOLDEN_HOUR_FAIL,
        { sessionId: currentSession.id, passRatio }
      );
    }
  }
}

function vote(userId, voteValue) {
  if (!currentSession || currentSession.phase !== 'voting') {
    return { error: 'Not in voting phase' };
  }
  const participant = currentSession.participants.find(p => p.clientId === userId);
  if (!participant) return { error: 'Not a participant' };
  if (participant.voted) return { error: 'Already voted' };

  participant.voted = true;
  participant.vote = voteValue;
  if (voteValue === 'pass') currentSession.passVotes++;
  else if (voteValue === 'fail') currentSession.failVotes++;
  else return { error: 'Vote must be pass or fail' };

  tick();
  return { success: true, session: getState() };
}

function getState() {
  if (!currentSession) return null;
  const remaining = Math.max(0, LISTEN_DURATION_MS - (Date.now() - currentSession.startedAt));
  return {
    id: currentSession.id,
    phase: currentSession.phase,
    clip: currentSession.phase === 'listening' ? currentSession.clip : undefined,
    participants: currentSession.participants.map(p => ({ username: p.username, voted: p.voted })),
    remainingMs: currentSession.phase === 'listening' ? remaining : 0,
    passVotes: currentSession.passVotes,
    failVotes: currentSession.failVotes,
    passed: currentSession.passed,
  };
}

function startScheduler(getActiveSessions) {
  if (timer) return;

  const run = () => {
    const now = new Date();
    if (now.getHours() === 20 && now.getMinutes() === 0 && !currentSession) {
      const pool = pickUsers(getActiveSessions());
      if (pool.length >= 3) {
        createGoldenHour(pool);
      } else {
        logger.info('golden hour skipped — insufficient users');
      }
    }
    tick();
  };

  run();
  timer = setInterval(run, CHECK_INTERVAL_MS);
  logger.info('golden hour scheduler started');
}

function stopScheduler() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

function forcePhase(phase) {
  if (currentSession) currentSession.phase = phase;
}

function reset() {
  currentSession = null;
}

module.exports = {
  startScheduler,
  stopScheduler,
  getState,
  vote,
  pickUsers,
  createGoldenHour,
  tick,
  forcePhase,
  reset,
};
