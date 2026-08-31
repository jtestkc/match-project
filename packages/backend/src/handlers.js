'use strict';

/**
 * WebSocket message handlers.
 *
 * Each handler receives a context object built per-connection by wsServer:
 *   { ws, send, broadcast, state, message }
 * where `state` is the mutable per-connection identity
 * ({ clientId, currentSessionId, isHost }) and `broadcast` relays to
 * every client in a session plus other pods via Redis pub/sub.
 */

const { v4: uuidv4 } = require('uuid');
const validator = require('validator');
const store = require('./sessionStore');
const redis = require('./redis');
const logger = require('./logger');
const config = require('./config');
const leaderboard = require('./leaderboard');

function sanitizeMessage(val) {
  return typeof val === 'string' ? validator.trim(val).slice(0, config.limits.messageMax) : '';
}

async function handleCreate(ctx) {
  const { message, state, send } = ctx;
  const username = message.username && typeof message.username === 'string' ? message.username.trim().slice(0, config.limits.usernameMax) : 'Host';
  const cleanUsername = /^[-\w\s.]+$/.test(username) ? username : 'Host';
  const pin = message.pin ? String(message.pin) : null;
  const maxUsers = typeof message.maxUsers === 'number'
    ? Math.min(Math.max(Math.round(message.maxUsers), config.session.minUsers), config.session.maxUsersHardCap)
    : config.session.maxUsersPerSession;

  const clientId = message.clientId && /^[-\w]+$/.test(message.clientId) ? message.clientId : uuidv4();
  const session = store.createSession({ hostClientId: clientId, username: cleanUsername, pin, maxUsers });

  state.clientId = clientId;
  state.currentSessionId = session.id;
  state.isHost = true;
  store.addClient(session, clientId, ctx.ws, cleanUsername, true);

  const rc = redis.getRedisClient();
  if (rc && redis.isConnected()) {
    await rc.hset(`${config.redis.keyPrefix}${session.id}`, {
      host: clientId,
      username: cleanUsername,
      pin: pin || '',
      maxUsers: maxUsers.toString(),
      videoId: '',
      videoTitle: '',
      currentState: 'idle',
      createdAt: Date.now().toString(),
    });
    await rc.expire(`${config.redis.keyPrefix}${session.id}`, config.redis.sessionTtlSeconds);
    await redis.saveUserSession(session.id, clientId, cleanUsername, true);
  }

  send({
    type: 'created',
    sessionId: session.id,
    username: cleanUsername,
    role: 'host',
    pin,
    maxUsers,
    clientId,
    users: store.buildUserList(session),
  });
  logger.info('session created', { sessionId: session.id, maxUsers });
}

async function joinOrRejoin(ctx, isRejoin) {
  const { message, state, send, broadcast } = ctx;
  const sessionId = message.sessionId;
  const username = message.username.trim().slice(0, config.limits.usernameMax);
  const clientId = message.clientId && /^[-\w]+$/.test(message.clientId) ? message.clientId : uuidv4();
  const pin = message.pin || null;

  let session = store.getSession(sessionId);
  if (!session) {
    session = await store.rehydrateFromRedis(sessionId);
  }
  if (!session) {
    send({ type: 'error', message: 'Session not found' });
    return;
  }
  if (session.clients.size >= session.maxUsers) {
    send({ type: 'error', message: `Session is full (max ${session.maxUsers} users)` });
    return;
  }
  if (session.pin && session.pin !== pin) {
    send({ type: 'error', message: 'Invalid PIN' });
    return;
  }

  state.clientId = clientId;
  state.currentSessionId = sessionId;
  const userIsHost = clientId === session.host;
  store.addClient(session, clientId, ctx.ws, username, userIsHost);
  await redis.saveUserSession(sessionId, clientId, username, userIsHost);
  await store.hydrateLatest(session);

  const users = store.buildUserList(session);
  send({
    type: 'joined',
    sessionId,
    username,
    role: userIsHost ? 'host' : 'guest',
    isHost: userIsHost,
    users,
    videoId: session.videoId,
    videoTitle: session.videoTitle,
    currentState: session.currentState,
    position: session.currentPosition,
    pin: session.pin,
    maxUsers: session.maxUsers,
    clientId,
  });

  send({
    type: 'state-init',
    payload: {
      videoId: session.videoId,
      videoTitle: session.videoTitle,
      currentState: session.currentState,
      currentPosition: session.currentPosition,
      host: session.host,
      serverTimestamp: Date.now(),
    },
  });

    broadcast(sessionId, { type: 'user_joined', username, users }, ctx.ws);

    // Re-broadcast the host's authoritative state so a freshly joined
    // guest (often on a different pod) receives the current video/position
    // even if session hydration was momentarily stale.
    if (session.videoId || session.currentState !== 'idle') {
      logger.debug('re-broadcasting host state on join', { sessionId, videoId: session.videoId, state: session.currentState, host: session.host, clientCount: session.clients.size });
      broadcast(
        sessionId,
        {
          type: 'sync',
          command: session.currentState === 'playing' ? 'play' : 'pause',
          videoId: session.videoId,
          videoTitle: session.videoTitle,
          position: session.currentPosition,
          state: session.currentState,
          timestamp: Date.now(),
        },
        ctx.ws,
      );
    }
  logger.info('user joined', { sessionId, clientId, rejoin: isRejoin, userCount: users.length });
}

async function handleSync(ctx) {
  const { message, state, send, broadcast } = ctx;
  const sessionId = state.currentSessionId;
  if (!sessionId) return;
  const session = store.getSession(sessionId);
  if (!session) return;

  const client = session.clients.get(state.clientId);
  if (!client || !client.isHost) {
    send({ type: 'error', message: 'Only host can send sync commands' });
    return;
  }

  const command = ['play', 'pause', 'seek', 'next', 'heartbeat', 'skipforward', 'skipback'].includes(message.command) ? message.command : null;
  if (!command && message.command) return;

  logger.debug('sync received', { sessionId, clientId: state.clientId, command, videoId: message.videoId, state: message.state });

  // Heartbeat: update position only, keep state.
  if (command === 'heartbeat') {
    const newPosition = typeof message.position === 'number' && message.position >= 0 ? message.position : session.currentPosition;
    session.currentPosition = newPosition;
    session.lastSyncTime = Date.now();
    await store.persist(session);
    broadcast(sessionId, {
      type: 'sync',
      command: 'heartbeat',
      position: newPosition,
      state: session.currentState,
      timestamp: Date.now(),
    }, ctx.ws);
    return;
  }

  const videoId = typeof message.videoId === 'string' && message.videoId.length <= config.limits.videoIdMax ? message.videoId : session.videoId;
  const videoTitle = typeof message.videoTitle === 'string' && message.videoTitle.length <= config.limits.videoTitleMax ? message.videoTitle : session.videoTitle;
  const newState = message.state === 'playing' || message.state === 'paused'
    ? message.state
    : (command === 'pause' ? 'paused' : (command === 'play' ? 'playing' : session.currentState));
  const newPosition = typeof message.position === 'number' && message.position >= 0 ? message.position : session.currentPosition;

  const prevVideoId = session.videoId;
  session.videoId = videoId;
  session.videoTitle = videoTitle;
  session.currentState = newState;
  session.currentPosition = newPosition;
  session.lastSyncTime = Date.now();

  if (newState === 'playing') store.startHeartbeat(sessionId, session);
  else store.stopHeartbeat(sessionId);

  // Track leaderboard events when a new track starts playing.
  if (newState === 'playing' && videoId && videoId !== prevVideoId) {
    leaderboard.trackEvent(leaderboard.EVENT_TYPES.TRACK_PLAY, { videoId, videoTitle });
  }

  broadcast(sessionId, {
    type: 'sync',
    command: message.command,
    videoId: session.videoId,
    videoTitle: session.videoTitle,
    position: newPosition,
    startTime: message.startTime,
    state: newState,
    timestamp: Date.now(),
  }, ctx.ws);

  await store.persist(session);
}

function handleSignaling(ctx) {
  const { message, state, send } = ctx;
  const sessionId = state.currentSessionId;
  if (!sessionId) return;
  const session = store.getSession(sessionId);
  if (!session) return;

  const forwarded = { ...message, sender: state.clientId };
  const target = session.clients.get(message.target);
  if (target && target.ws && target.ws.readyState === 1) {
    // Target is local — deliver directly, no Redis relay needed (avoids double-delivery).
    target.ws.send(JSON.stringify(forwarded));
  } else {
    // Target not on this pod — relay via Redis for cross-pod delivery.
    redis.publishBroadcast(sessionId, forwarded);
  }
}

async function handleChat(ctx) {
  const { message, state, broadcast } = ctx;
  const sessionId = state.currentSessionId;
  if (!sessionId) return;
  const session = store.getSession(sessionId);
  if (!session) return;

  const cleanMsg = sanitizeMessage(message.message);
  if (!cleanMsg) return;
  const client = session.clients.get(state.clientId);
  broadcast(sessionId, {
    type: 'chat',
    username: client?.username || 'Unknown',
    message: cleanMsg,
    timestamp: Date.now(),
  });
}

async function handleTransferHost(ctx) {
  const { message, state, send, broadcast } = ctx;
  const sessionId = state.currentSessionId;
  if (!sessionId) return;
  const session = store.getSession(sessionId);
  if (!session) return;

  const currentClient = session.clients.get(state.clientId);
  if (!currentClient || !currentClient.isHost) {
    send({ type: 'error', message: 'Only host can transfer host privileges' });
    return;
  }
  if (!message.newHostClientId || !/^[-\w]+$/.test(message.newHostClientId)) {
    send({ type: 'error', message: 'Invalid target client ID' });
    return;
  }
  const newHostClient = session.clients.get(message.newHostClientId);
  if (!newHostClient) {
    send({ type: 'error', message: 'User not found in session' });
    return;
  }

  session.host = message.newHostClientId;
  currentClient.isHost = false;
  newHostClient.isHost = true;

  const users = store.buildUserList(session);
  broadcast(sessionId, {
    type: 'host_transferred',
    newHost: newHostClient.username,
    newHostClientId: message.newHostClientId,
    users,
  }, ctx.ws);

  await redis.saveUserSession(sessionId, state.clientId, currentClient.username, false);
  await redis.saveUserSession(sessionId, message.newHostClientId, newHostClient.username, true);
  logger.info('host transferred', { sessionId, to: message.newHostClientId });
}

async function handleKick(ctx) {
  const { message, state, send, broadcast } = ctx;
  const sessionId = state.currentSessionId;
  if (!sessionId) return;
  const session = store.getSession(sessionId);
  if (!session) return;

  const client = session.clients.get(state.clientId);
  if (!client || !client.isHost) {
    send({ type: 'error', message: 'Only host can kick users' });
    return;
  }
  if (!message.targetClientId || !/^[-\w]+$/.test(message.targetClientId)) {
    send({ type: 'error', message: 'Invalid target client ID' });
    return;
  }
  if (message.targetClientId === session.host) {
    send({ type: 'error', message: 'Cannot kick the host' });
    return;
  }

  const kicked = store.kickClient(sessionId, message.targetClientId);
  if (!kicked) {
    send({ type: 'error', message: 'User not found in session' });
    return;
  }

  const users = store.buildUserList(session);
  broadcast(sessionId, {
    type: 'user_kicked',
    targetClientId: message.targetClientId,
    username: kicked.username,
    users,
  }, ctx.ws);

  await redis.deleteUserSession(sessionId, message.targetClientId);
  logger.info('user kicked via ws', { sessionId, target: message.targetClientId });
}

async function handleMute(ctx) {
  const { message, state, send, broadcast } = ctx;
  const sessionId = state.currentSessionId;
  if (!sessionId) return;
  const session = store.getSession(sessionId);
  if (!session) return;

  const client = session.clients.get(state.clientId);
  if (!client || !client.isHost) {
    send({ type: 'error', message: 'Only host can mute users' });
    return;
  }
  if (!message.targetClientId || !/^[-\w]+$/.test(message.targetClientId)) {
    send({ type: 'error', message: 'Invalid target client ID' });
    return;
  }

  const muted = message.muted !== false;
  store.setMuted(sessionId, message.targetClientId, muted);

  broadcast(sessionId, {
    type: 'user_muted',
    targetClientId: message.targetClientId,
    muted,
  }, ctx.ws);

  const targetClient = session.clients.get(message.targetClientId);
  if (targetClient && targetClient.ws && targetClient.ws.readyState === 1) {
    try {
      targetClient.ws.send(JSON.stringify({
        type: 'muted',
        muted,
      }));
    } catch { /* noop */ }
  }

  logger.info('user mute toggled', { sessionId, target: message.targetClientId, muted });
}

function handleReady(ctx) {
  const { message, state, broadcast } = ctx;
  if (!state.currentSessionId) return;
  broadcast(state.currentSessionId, { type: 'ready', userId: state.clientId, username: message.username });
}

function handleRequestSync(ctx) {
  const { message, state } = ctx;
  const sessionId = state.currentSessionId;
  if (!sessionId) return;
  const session = store.getSession(sessionId);
  if (!session) return;
  const forwarded = { type: 'request_sync', target: message.target, sender: state.clientId };
  const target = session.clients.get(message.target);
  if (target && target.ws && target.ws.readyState === 1) {
    target.ws.send(JSON.stringify(forwarded));
  } else {
    redis.publishBroadcast(sessionId, forwarded);
  }
}

const handlers = {
  create: handleCreate,
  join: (ctx) => joinOrRejoin(ctx, false),
  rejoin: (ctx) => joinOrRejoin(ctx, true),
  sync: handleSync,
  offer: handleSignaling,
  answer: handleSignaling,
  'ice-candidate': handleSignaling,
  chat: handleChat,
  transfer_host: handleTransferHost,
  kick: handleKick,
  mute: handleMute,
  ready: handleReady,
  request_sync: handleRequestSync,
  disconnect: (ctx) => { try { ctx.ws.close(); } catch { /* noop */ } },
};

module.exports = handlers;
