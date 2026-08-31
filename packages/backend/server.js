'use strict';

/**
 * TRAP HOUSE backend entrypoint.
 *
 * Wires together Express (HTTP + REST), the WebSocket sync layer, the NTP
 * time server, and Redis. Fully degrades when optional dependencies
 * (Redis, S3, YouTube microservice) are unavailable.
 */

const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const multer = require('multer');

const config = require('./src/config');
const logger = require('./src/logger');
const redis = require('./src/redis');
const db = require('./src/db');
const store = require('./src/sessionStore');
const { registerRoutes, initS3 } = require('./src/routes');
const { createWsServer } = require('./src/wsServer');
const ntp = require('./ntp');
const sweeper = require('./src/sweeper');
const goldenHour = require('./src/goldenHour');

const app = express();
const server = http.createServer(app);

app.use(helmet());
app.use(cors({ origin: config.cors.origin }));
app.use(express.json());

registerRoutes(app);

app.use((err, req, res, next) => {
  logger.error('unhandled request error', { error: err.message });
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: 'Invalid file upload' });
  }
  if (config.server.environment === 'production') {
    return res.status(500).json({ error: 'Internal server error' });
  }
  res.status(500).json({ error: err.message, stack: err.stack });
});

const wss = createWsServer(server);

async function start() {
  try {
    await initS3();
  } catch (error) {
    logger.warn('s3 init skipped', { error: error.message });
  }

  try {
    await db.initDb();
  } catch (error) {
    logger.warn('postgres unavailable — running without persistent storage', { error: error.message });
  }

  try {
    await redis.initRedis();
    const recovered = await redis.recoverActiveSessions(store.activeSessions);
    if (recovered > 0) logger.info('sessions recovered from redis', { count: recovered });
  } catch (error) {
    logger.warn('redis unavailable — running in-memory only', { error: error.message });
  }

  try {
    ntp.startNtpServer();
  } catch (error) {
    logger.warn('ntp server skipped', { error: error.message });
  }

  sweeper.start(store.activeSessions);
  goldenHour.startScheduler(() => store.activeSessions);

  server.listen(config.server.port, config.server.host, () => {
    logger.info('server listening', { port: config.server.port, host: config.server.host, wsPath: '/ws' });
  });
}

async function shutdown(signal) {
  logger.info('shutdown initiated', { signal });

  sweeper.stop();
  wss.close(() => logger.info('websocket server closed'));

  const rc = redis.getRedisClient();
  if (rc && redis.isConnected()) {
    try {
      for (const [sessionId, session] of store.activeSessions.entries()) {
        await rc.hset(`${config.redis.keyPrefix}${sessionId}`, {
          host: session.host,
          pin: session.pin || '',
          maxUsers: session.maxUsers.toString(),
          videoId: session.videoId || '',
          videoTitle: session.videoTitle || '',
          currentState: session.currentState || 'idle',
          currentPosition: (session.currentPosition || 0).toString(),
          createdAt: (session.createdAt || Date.now()).toString(),
        });
        await rc.expire(`${config.redis.keyPrefix}${sessionId}`, config.redis.sessionTtlSeconds);
      }
    } catch (err) {
      logger.error('failed to persist sessions during shutdown', { error: err.message });
    }

    const reconnectMsg = JSON.stringify({
      type: 'reconnect',
      reconnect_after: 5000,
      message: 'Server is restarting — please wait 5 seconds',
    });
    for (const client of wss.clients) {
      if (client.readyState === 1) {
        try { client.send(reconnectMsg); } catch { /* ignore */ }
      }
    }

    await new Promise((r) => setTimeout(r, 5000));
    try { await rc.quit(); } catch { /* ignore */ }
  }

  server.close(() => {
    logger.info('shutdown complete');
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

start();
