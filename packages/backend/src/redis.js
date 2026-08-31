'use strict';

/**
 * Redis integration: session persistence, user roster, and cross-pod pub/sub.
 *
 * The server degrades gracefully to in-memory-only mode when Redis is unavailable,
 * so a missing Redis should never take the whole service down.
 */

const Redis = require('ioredis');
const crypto = require('crypto');
const logger = require('./logger');
const config = require('./config');

let redisClient = null;
let subscriber = null;
let isConnected = false;
let connectionAttempted = false;
let errorLogged = false;

const POD_ID = process.env.HOSTNAME || crypto.randomUUID();

function buildUrl() {
  if (config.redis.url) return config.redis.url;
  return `redis://${config.redis.host}:${config.redis.port}`;
}

let reconnectAttempts = 0;

function retryStrategy(times) {
  reconnectAttempts = times;
  if (times > 10) {
    logger.error('redis max reconnection attempts reached, giving up');
    return null;
  }
  const delay = Math.min(Math.round(100 * Math.pow(2, times)), 30000);
  const jitter = Math.round(delay * 0.1 * Math.random());
  logger.warn('redis reconnecting', { attempt: times, delayMs: delay + jitter });
  return delay + jitter;
}

function clientOptions() {
  return {
    maxRetriesPerRequest: 5,
    retryStrategy,
    lazyConnect: true,
    enableOfflineQueue: false,
    reconnectOnError: (err) => {
      const targetError = 'READONLY';
      if (err.message.includes(targetError)) {
        return true;
      }
      return false;
    },
  };
}

async function initRedis() {
  const url = buildUrl();

  redisClient = new Redis(url, clientOptions());
  redisClient.on('connect', () => {
    isConnected = true;
    errorLogged = false;
    reconnectAttempts = 0;
    logger.info('redis connected', { url: config.redis.url || `${config.redis.host}:${config.redis.port}` });
  });
  redisClient.on('error', (err) => {
    if (!errorLogged) {
      logger.error('redis connection error', { code: err?.code || err?.message, attempt: reconnectAttempts });
      errorLogged = true;
    }
    isConnected = false;
  });
  redisClient.on('close', () => {
    isConnected = false;
    errorLogged = false;
  });

  await redisClient.connect();

  subscriber = new Redis(url, { ...clientOptions(), retryStrategy: undefined });
  subscriber.on('connect', () => {
    reconnectAttempts = 0;
    logger.info('redis subscriber connected');
  });
  subscriber.on('error', (err) => logger.error('redis subscriber error', { message: err?.message || err }));
  await subscriber.connect();

  return redisClient;
}

function getRedisClient() {
  return redisClient;
}

function isRedisConnected() {
  return isConnected;
}

async function getSession(sessionId) {
  if (!redisClient || !isConnected) return null;
  try {
    const data = await redisClient.hgetall(`${config.redis.keyPrefix}${sessionId}`);
    return Object.keys(data).length > 0 ? data : null;
  } catch (error) {
    logger.error('redis getSession failed', { sessionId, error: error.message });
    return null;
  }
}

async function setSession(sessionId, data) {
  if (!redisClient || !isConnected) return;
  try {
    await redisClient.hset(`${config.redis.keyPrefix}${sessionId}`, data);
    await redisClient.expire(`${config.redis.keyPrefix}${sessionId}`, config.redis.sessionTtlSeconds);
  } catch (error) {
    logger.error('redis setSession failed', { sessionId, error: error.message });
  }
}

async function deleteSession(sessionId) {
  if (!redisClient || !isConnected) return;
  try {
    await redisClient.del(`${config.redis.keyPrefix}${sessionId}`);
    await redisClient.del(`${config.redis.keyPrefix}${sessionId}:users`);
  } catch (error) {
    logger.error('redis deleteSession failed', { sessionId, error: error.message });
  }
}

async function saveUserSession(sessionId, clientId, username, isHost) {
  if (!redisClient || !isConnected) return;
  try {
    const key = `${config.redis.keyPrefix}${sessionId}:users`;
    await redisClient.hset(key, clientId, JSON.stringify({ username, isHost }));
    await redisClient.expire(key, config.redis.sessionTtlSeconds);
  } catch (error) {
    logger.error('redis saveUserSession failed', { sessionId, clientId, error: error.message });
  }
}

async function getUserSession(sessionId, clientId) {
  if (!redisClient || !isConnected) return null;
  try {
    const raw = await redisClient.hget(`${config.redis.keyPrefix}${sessionId}:users`, clientId);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    logger.error('redis getUserSession failed', { sessionId, clientId, error: error.message });
    return null;
  }
}

async function deleteUserSession(sessionId, clientId) {
  if (!redisClient || !isConnected) return;
  try {
    await redisClient.hdel(`${config.redis.keyPrefix}${sessionId}:users`, clientId);
  } catch (error) {
    logger.error('redis deleteUserSession failed', { sessionId, clientId, error: error.message });
  }
}

async function publishBroadcast(sessionId, message) {
  if (!redisClient || !isConnected) return;
  try {
    const payload = JSON.stringify({ _podId: POD_ID, _sessionId: sessionId, ...message });
    await redisClient.publish(`${config.redis.keyPrefix}${sessionId}:broadcast`, payload);
  } catch (error) {
    logger.error('redis publishBroadcast failed', { sessionId, error: error.message });
  }
}

function subscribeToBroadcasts(handler) {
  if (!subscriber || !isConnected) {
    const retryInterval = setInterval(() => {
      if (subscriber && isConnected) {
        clearInterval(retryInterval);
        doSubscribe(handler);
      }
    }, 1000);
    return;
  }
  doSubscribe(handler);
}

function doSubscribe(handler) {
  subscriber.psubscribe(`${config.redis.keyPrefix}*:broadcast`, (err, count) => {
    if (err) {
      logger.error('redis psubscribe failed', { error: err.message });
      return;
    }
    logger.debug('redis pubsub subscribed', { pattern: `${config.redis.keyPrefix}*:broadcast`, count });
  });

  subscriber.on('pmessage', (pattern, channel, message) => {
    try {
      const parsed = JSON.parse(message);
      if (parsed._podId === POD_ID) return;
      handler(parsed._sessionId, parsed);
    } catch (e) {
      logger.error('redis pubsub parse failed', { error: e.message });
    }
  });
}

/**
 * Rehydrate sessions from Redis on cold start so a restarted pod rejoins existing rooms.
 */
async function recoverActiveSessions(activeSessionsMap) {
  if (!redisClient || !isConnected) {
    logger.info('redis unavailable — skipping session recovery');
    return 0;
  }
  try {
    const keys = await redisClient.keys(`${config.redis.keyPrefix}*`);
    if (!keys || keys.length === 0) {
      logger.debug('no sessions to recover from redis');
      return 0;
    }
    let recovered = 0;
    for (const key of keys) {
      if (key.endsWith(':users') || key.endsWith(':broadcast')) continue;
      try {
        const data = await redisClient.hgetall(key);
        if (!data || !data.host) continue;
        const sessionId = key.replace(config.redis.keyPrefix, '');
        activeSessionsMap.set(sessionId, {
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
        });
        recovered++;
      } catch (parseErr) {
        logger.error('failed to parse session key', { key, error: parseErr.message });
      }
    }
    logger.info('recovered sessions from redis', { count: recovered });
    return recovered;
  } catch (err) {
    logger.error('session recovery failed', { error: err.message });
    return 0;
  }
}

module.exports = {
  initRedis,
  getRedisClient,
  getSession,
  setSession,
  deleteSession,
  saveUserSession,
  getUserSession,
  deleteUserSession,
  recoverActiveSessions,
  publishBroadcast,
  subscribeToBroadcasts,
  isConnected: isRedisConnected,
};
