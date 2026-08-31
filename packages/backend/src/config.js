'use strict';

/**
 * Centralized, environment-driven configuration.
 * All tunables live here so deployment environments stay declarative.
 */

function int(value, fallback) {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
}

const config = {
  server: {
    port: int(process.env.PORT, 3001),
    host: process.env.HOST || '0.0.0.0',
    environment: process.env.NODE_ENV || 'development',
  },

  cors: {
    origin: process.env.CORS_ORIGIN || '*',
  },

  redis: {
    url: process.env.REDIS_URL || null,
    host: process.env.REDIS_HOST || 'localhost',
    port: int(process.env.REDIS_PORT, 6379),
    keyPrefix: 'session:',
    sessionTtlSeconds: int(process.env.REDIS_SESSION_TTL, 3600 * 24),
  },

  youtube: {
    apiUrl: process.env.YT_API_URL || 'http://localhost:3002',
    proxyPath: '/api/youtube',
  },

  session: {
    maxUsersPerSession: int(process.env.MAX_USERS_PER_SESSION, 20),
    maxUsersHardCap: 20,
    minUsers: 2,
    idLength: 8,
    leaveDebounceMs: int(process.env.LEAVE_DEBOUNCE_MS, 3000),
  },

  limits: {
    usernameMax: int(process.env.USERNAME_MAX, 30),
    pinMin: int(process.env.PIN_MIN, 4),
    pinMax: int(process.env.PIN_MAX, 8),
    messageMax: int(process.env.MESSAGE_MAX, 1000),
    videoIdMax: int(process.env.VIDEO_ID_MAX, 50),
    videoTitleMax: int(process.env.VIDEO_TITLE_MAX, 200),
    clientIdMax: int(process.env.CLIENT_ID_MAX, 64),
  },

  rateLimit: {
    windowMs: int(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    api: int(process.env.RATE_LIMIT_API, 100),
    upload: int(process.env.RATE_LIMIT_UPLOAD, 10),
    diag: int(process.env.RATE_LIMIT_DIAG, 5),
    youtubeWindowMs: int(process.env.RATE_LIMIT_YOUTUBE_WINDOW_MS, 60 * 1000),
    youtube: int(process.env.RATE_LIMIT_YOUTUBE, 30),
    wsMaxPerIp: int(process.env.WS_RATE_LIMIT_MAX, 20),
    wsWindowMs: int(process.env.WS_RATE_LIMIT_WINDOW_MS, 60 * 1000),
  },

  heartbeat: {
    intervalMs: int(process.env.HEARTBEAT_INTERVAL_MS, 3000),
  },

  logging: {
    level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
  },
};

module.exports = config;
