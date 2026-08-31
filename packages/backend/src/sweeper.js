'use strict';

const logger = require('./logger');
const store = require('./sessionStore');
const config = require('./config');

const STALE_MS = 30 * 60 * 1000;
const SWEEP_INTERVAL_MS = 5 * 60 * 1000;
const EMPTY_TTL_MS = 5 * 60 * 1000;

let timer = null;

function start(activeSessions) {
  if (timer) return;
  timer = setInterval(() => {
    const now = Date.now();
    let swept = 0;
    for (const [id, session] of activeSessions.entries()) {
      if (store.isEmpty(session)) {
        if (now - (session.lastSyncTime || session.createdAt) > EMPTY_TTL_MS) {
          store.destroy(id);
          swept++;
        }
        continue;
      }
      if (session.currentState === 'idle' && now - session.createdAt > STALE_MS && session.clients.size === 0) {
        store.destroy(id);
        swept++;
      }
    }
    if (swept > 0) logger.info('sweeper removed stale sessions', { count: swept });
  }, SWEEP_INTERVAL_MS);
  logger.info('session sweeper started', { intervalMs: SWEEP_INTERVAL_MS });
}

function stop() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

module.exports = { start, stop };
