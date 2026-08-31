'use strict';

/**
 * In-memory session registry.
 *
 * Each session keeps a Map of clients (clientId -> { ws, username, isHost }).
 * Authoritative metadata is mirrored to Redis so other pods and restarts stay consistent.
 */

const { v4: uuidv4 } = require('uuid');
const redis = require('./redis');
const logger = require('./logger');
const config = require('./config');

const activeSessions = new Map();
const heartbeatTimers = new Map();
const mutedUsers = new Map(); // sessionId -> Set<clientId>

function generateSessionId() {
  return uuidv4().substring(0, config.session.idLength).toUpperCase();
}

function buildUserList(session) {
  return Array.from(session.clients.entries()).map(([id, c]) => ({
    clientId: id,
    username: c.username,
    isHost: c.isHost,
  }));
}

function createSession({ hostClientId, username, pin, maxUsers }) {
  const sessionId = generateSessionId();
  const session = {
    id: sessionId,
    host: hostClientId,
    pin: pin || null,
    maxUsers: Math.min(Math.max(maxUsers || config.session.maxUsersPerSession, config.session.minUsers), config.session.maxUsersHardCap),
    clients: new Map([[hostClientId, { ws: null, username, isHost: true }]]),
    videoId: null,
    videoTitle: null,
    currentState: 'idle',
    currentPosition: 0,
    lastSyncTime: Date.now(),
    createdAt: Date.now(),
  };
  activeSessions.set(sessionId, session);
  return session;
}

function getSession(sessionId) {
  return activeSessions.get(sessionId) || null;
}

/**
 * Rebuild a session object from Redis when a client lands on a pod that doesn't
 * have it cached yet (cross-pod join / rejoin).
 */
async function rehydrateFromRedis(sessionId) {
  const data = await redis.getSession(sessionId);
  if (!data || !data.host) return null;

  const session = {
    id: sessionId,
    host: data.host,
    pin: data.pin || null,
    maxUsers: parseInt(data.maxUsers, 10) || config.session.maxUsersPerSession,
    clients: new Map(),
    videoId: data.videoId || null,
    videoTitle: data.videoTitle || null,
    currentState: data.currentState || 'idle',
    currentPosition: parseFloat(data.currentPosition) || 0,
    lastSyncTime: parseInt(data.lastSync, 10) || Date.now(),
    createdAt: parseInt(data.createdAt, 10) || Date.now(),
  };
  activeSessions.set(sessionId, session);
  await loadClientsFromRedis(session, sessionId);
  logger.debug('session rehydrated from redis', { sessionId });
  return session;
}

async function loadClientsFromRedis(session, sessionId) {
  const rc = redis.getRedisClient();
  if (!rc) return;
  try {
    const users = await rc.hgetall(`${config.redis.keyPrefix}${sessionId}:users`);
    if (!users) return;
    for (const [cid, raw] of Object.entries(users)) {
      if (session.clients.has(cid)) continue;
      try {
        const parsed = JSON.parse(raw);
        session.clients.set(cid, { ws: null, username: parsed.username, isHost: !!parsed.isHost });
      } catch {
        /* ignore malformed roster entries */
      }
    }
  } catch (error) {
    logger.error('loadClientsFromRedis failed', { sessionId, error: error.message });
  }
}

function addClient(session, clientId, ws, username, isHost) {
  // Close any stale socket still bound to this clientId.
  const existing = session.clients.get(clientId);
  if (existing && existing.ws && existing.ws !== ws) {
    try { existing.ws.close(); } catch { /* noop */ }
  }
  session.clients.set(clientId, { ws, username, isHost: session.host === clientId ? true : isHost });
}

function removeClient(session, clientId) {
  session.clients.delete(clientId);
}

function isEmpty(session) {
  return session.clients.size === 0;
}

async function persist(session) {
  const rc = redis.getRedisClient();
  if (!rc || !redis.isConnected()) return;
  try {
    await rc.hset(`${config.redis.keyPrefix}${session.id}`, {
      host: session.host,
      pin: session.pin || '',
      maxUsers: session.maxUsers.toString(),
      videoId: session.videoId || '',
      videoTitle: session.videoTitle || '',
      currentState: session.currentState || 'idle',
      currentPosition: (session.currentPosition || 0).toString(),
      lastSync: Date.now().toString(),
      createdAt: (session.createdAt || Date.now()).toString(),
    });
    await rc.expire(`${config.redis.keyPrefix}${session.id}`, config.redis.sessionTtlSeconds);
  } catch (error) {
    logger.error('session persist failed', { sessionId: session.id, error: error.message });
  }
}

async function hydrateLatest(session) {
  const rc = redis.getRedisClient();
  if (!rc || !redis.isConnected()) return;
  try {
    const latest = await rc.hgetall(`${config.redis.keyPrefix}${session.id}`);
    if (!latest || !latest.currentState) return;
    session.currentState = latest.currentState;
    session.currentPosition = parseFloat(latest.currentPosition) || session.currentPosition;
    if (latest.videoId) session.videoId = latest.videoId;
    if (latest.videoTitle) session.videoTitle = latest.videoTitle;
    session.lastSyncTime = parseInt(latest.lastSync, 10) || session.lastSyncTime;
  } catch { /* best-effort */ }
}

function startHeartbeat(sessionId, session) {
  stopHeartbeat(sessionId);
  const interval = setInterval(async () => {
    if (!session || session.currentState !== 'playing') {
      stopHeartbeat(sessionId);
      return;
    }
    const rc = redis.getRedisClient();
    if (!rc) return;
    const elapsed = Date.now() - session.lastSyncTime;
    const estimatedPos = elapsed > 0 ? session.currentPosition + elapsed / 1000 : session.currentPosition;
    await persist({ ...session, currentPosition: estimatedPos, currentState: 'playing' });
  }, config.heartbeat.intervalMs);
  heartbeatTimers.set(sessionId, interval);
}

function stopHeartbeat(sessionId) {
  if (heartbeatTimers.has(sessionId)) {
    clearInterval(heartbeatTimers.get(sessionId));
    heartbeatTimers.delete(sessionId);
  }
}

function getPublicSessionList() {
  const list = [];
  for (const session of activeSessions.values()) {
    list.push({
      id: session.id,
      hasPin: !!session.pin,
      maxUsers: session.maxUsers,
      userCount: session.clients.size,
      videoTitle: session.videoTitle,
      currentState: session.currentState,
      createdAt: session.createdAt,
    });
  }
  return list;
}

function isMuted(sessionId, clientId) {
  return mutedUsers.has(sessionId) && mutedUsers.get(sessionId).has(clientId);
}

function setMuted(sessionId, clientId, muted) {
  if (!mutedUsers.has(sessionId)) mutedUsers.set(sessionId, new Set());
  if (muted) mutedUsers.get(sessionId).add(clientId);
  else mutedUsers.get(sessionId).delete(clientId);
}

function kickClient(sessionId, clientId) {
  const session = activeSessions.get(sessionId);
  if (!session) return null;
  const client = session.clients.get(clientId);
  if (!client) return null;
  if (client.ws && client.ws.readyState === 1) { // WebSocket.OPEN
    try { client.ws.send(JSON.stringify({ type: 'kicked', reason: 'You have been removed from the session' })); } catch { /* noop */ }
    try { client.ws.close(); } catch { /* noop */ }
  }
  session.clients.delete(clientId);
  return client;
}

function getSessionMeta(sessionId) {
  const session = activeSessions.get(sessionId);
  if (!session) return null;
  return {
    id: session.id,
    hasPin: !!session.pin,
    maxUsers: session.maxUsers,
    userCount: session.clients.size,
    users: buildUserList(session),
    host: session.host,
    videoId: session.videoId,
    videoTitle: session.videoTitle,
    currentState: session.currentState,
    currentPosition: session.currentPosition,
    createdAt: session.createdAt,
  };
}

function destroy(sessionId) {
  stopHeartbeat(sessionId);
  activeSessions.delete(sessionId);
}

module.exports = {
  activeSessions,
  generateSessionId,
  buildUserList,
  createSession,
  getSession,
  rehydrateFromRedis,
  loadClientsFromRedis,
  addClient,
  removeClient,
  isEmpty,
  persist,
  hydrateLatest,
  startHeartbeat,
  stopHeartbeat,
  destroy,
  getPublicSessionList,
  getSessionMeta,
  kickClient,
  isMuted,
  setMuted,
};
