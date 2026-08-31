'use strict';

/**
 * WebSocket transport layer.
 *
 * Responsibilities:
 *  - Manage the WebSocket.Server lifecycle on path /ws
 *  - JWT handshake auth (?token=) before any connection is established
 *  - Per-IP connection rate limiting
 *  - Route validated inbound messages to handlers
 *  - Broadcast to session members + relay to other pods via Redis pub/sub
 *  - Debounced leave handling on disconnect, with host auto-promotion
 */

const WebSocket = require('ws');
const handlers = require('./handlers');
const store = require('./sessionStore');
const redis = require('./redis');
const logger = require('./logger');
const config = require('./config');
const validation = require('./validation');
const auth = require('./auth');

const WS_PATH = '/ws';

function createWsServer(server) {
  const wss = new WebSocket.Server({ noServer: true });
  const wsRateMap = new Map();
  // Shared across connections so a reconnect on a fresh socket can cancel a
  // pending leave timeout (per-connection maps couldn't).
  const leaveTimeouts = new Map();
  // Track messages published locally so handlePubSubBroadcast can skip
  // re-delivering them to the same local clients (double-delivery on single pod).
  const localBroadcastIds = new Map();

  // JWT handshake: validate ?token=<jwt> at upgrade time, before any WS
  // connection is established. Missing/invalid tokens get an HTTP 401.
  server.on('upgrade', (req, socket, head) => {
    let url;
    try {
      url = new URL(req.url || '', 'http://localhost');
    } catch {
      socket.destroy();
      return;
    }
    if (url.pathname !== WS_PATH) {
      socket.destroy();
      return;
    }
    const token = url.searchParams.get('token');
    if (token) {
      const result = auth.verifyToken(token);
      if (!result.valid) {
        logger.warn('ws upgrade rejected: invalid token');
        socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });

  function broadcastToSession(sessionId, message, excludeWs = null) {
    const session = store.getSession(sessionId);
    if (!session) return;

    const messageStr = JSON.stringify(message);
    let sent = 0;
    session.clients.forEach((client) => {
      if (client.ws && client.ws !== excludeWs && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(messageStr);
        sent++;
      }
    });
    logger.debug('broadcast sent', { sessionId, type: message.type, sent, clientCount: session.clients.size });
    // Track this message so handlePubSubBroadcast can skip re-delivering it locally.
    const msgSig = sessionId + '|' + message.type + '|' + Date.now();
    localBroadcastIds.set(msgSig, Date.now());
    // Attach the signature so the relay handler can deduplicate.
    redis.publishBroadcast(sessionId, { ...message, _localSig: msgSig });
  }

  // Cross-pod relay: deliver to local clients of the session.
  function handlePubSubBroadcast(sessionId, message) {
    // Skip messages that were just published locally — broadcastToSession already
    // delivered them to local clients. This prevents double-delivery on single-pod.
    if (message._localSig && localBroadcastIds.has(message._localSig)) {
      localBroadcastIds.delete(message._localSig);
      return;
    }
    // Strip the internal dedup field so it never leaks to client payloads.
    if (message._localSig) delete message._localSig;
    const session = store.getSession(sessionId);
    if (!session) return;
    if (message.type === 'user_left' && message.clientId) {
      session.clients.delete(message.clientId);
    }
    // Forward addressed messages to the correct local peer.
    if (message.type === 'offer' || message.type === 'answer' || message.type === 'ice-candidate' || message.type === 'request_sync') {
      const target = session.clients.get(message.target);
      if (target && target.ws && target.ws.readyState === WebSocket.OPEN) {
        target.ws.send(JSON.stringify(message));
      }
      return;
    }
    const messageStr = JSON.stringify(message);
    session.clients.forEach((client) => {
      if (client.ws && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(messageStr);
      }
    });
  }

  redis.subscribeToBroadcasts(handlePubSubBroadcast);

  wss.on('connection', (ws, req) => {
    const ip = (req.headers['x-forwarded-for']?.split(',')[0]?.trim()) || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const timestamps = (wsRateMap.get(ip) || []).filter((t) => now - t < config.rateLimit.wsWindowMs);
    if (timestamps.length >= config.rateLimit.wsMaxPerIp) {
      logger.warn('ws rate limit exceeded', { ip });
      ws.close(1013, 'Too many connections');
      return;
    }
    timestamps.push(now);
    wsRateMap.set(ip, timestamps);

    const state = { clientId: null, currentSessionId: null, isHost: false };

    const send = (obj) => {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
    };

    logger.info('client connected', { ip });

    ws.on('message', async (data) => {
      try {
        const parsed = JSON.parse(data.toString());
        const result = validation.validate(parsed);
        if (!result.valid) {
          logger.warn('invalid message', { type: parsed?.type, details: result.details });
          send({ type: 'error', message: 'Invalid message format' });
          return;
        }
        const handler = handlers[result.data.type];
        if (!handler) return;
        await handler({ ws, send, broadcast: broadcastToSession, state, message: result.data });
        // A successful join/rejoin means this client is alive again; cancel any
        // pending leave timeout scheduled from the previous socket's close.
        if (state.clientId) {
          const pending = leaveTimeouts.get(state.clientId);
          if (pending) clearTimeout(pending);
          leaveTimeouts.delete(state.clientId);
        }
      } catch (error) {
        logger.error('message processing error', { error: error.message });
      }
    });

    ws.on('close', () => {
      logger.info('client disconnected', { clientId: state.clientId });
      if (!state.currentSessionId) return;
      const session = store.getSession(state.currentSessionId);
      if (!session) return;

      const client = session.clients.get(state.clientId);
      if (client && client.ws !== ws) return; // reconnected on a fresh socket

      const timeout = setTimeout(async () => {
        leaveTimeouts.delete(state.clientId);
        store.removeClient(session, state.clientId);
        await redis.deleteUserSession(state.currentSessionId, state.clientId);

        if (store.isEmpty(session)) {
          store.destroy(state.currentSessionId);
          logger.info('session removed (empty)', { sessionId: state.currentSessionId });
          return;
        }

        const remaining = Array.from(session.clients.values());
        const hostClient = remaining.find((c) => c.isHost);
        if (!hostClient) {
          // Promote the first remaining client to host.
          const [newHostId, newHost] = session.clients.entries().next().value;
          session.host = newHostId;
          newHost.isHost = true;
          if (newHost.ws && newHost.ws.readyState === WebSocket.OPEN) {
            newHost.ws.send(JSON.stringify({ type: 'promoted_to_host', sessionId: state.currentSessionId }));
          }
          broadcastToSession(state.currentSessionId, { type: 'new_host', hostId: newHostId });
          await redis.saveUserSession(state.currentSessionId, newHostId, newHost.username, true);
        }

        const users = store.buildUserList(session);
        broadcastToSession(state.currentSessionId, {
          type: 'user_left',
          clientId: state.clientId,
          username: client?.username,
          users,
        });
      }, config.session.leaveDebounceMs);

      leaveTimeouts.set(state.clientId, timeout);
    });

    ws.on('error', (error) => {
      logger.error('ws error', { clientId: state.clientId, error: error.message });
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'error', message: 'An unexpected error occurred' }));
      }
    });
  });

  // Periodically purge stale local broadcast signatures (older than 10s).
  setInterval(() => {
    const now = Date.now();
    for (const [sig, ts] of localBroadcastIds) {
      if (now - ts > 10000) localBroadcastIds.delete(sig);
    }
  }, 5000);

  return wss;
}

module.exports = { createWsServer };
