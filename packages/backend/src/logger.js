'use strict';

/**
 * Structured logger.
 * In production emits one JSON object per line; in development it stays human-readable.
 */

const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };
const currentLevel = LEVELS[process.env.LOG_LEVEL] ?? (process.env.NODE_ENV === 'production' ? LEVELS.info : LEVELS.debug);
const isProd = process.env.NODE_ENV === 'production';

function emit(level, args) {
  if (LEVELS[level] > currentLevel) return;
  const ts = new Date().toISOString();
  const parts = args.map((a) => (typeof a === 'object' && a !== null ? safeStringify(a) : a));

  if (isProd) {
    process.stdout.write(JSON.stringify({ ts, level, msg: parts.join(' ') }) + '\n');
  } else {
    const tag = level.toUpperCase().padEnd(5);
    process.stdout.write(`${ts} ${tag} ${parts.join(' ')}\n`);
  }
}

function safeStringify(obj) {
  try {
    return JSON.stringify(obj);
  } catch {
    return '[unserializable]';
  }
}

const logger = {
  error: (...a) => emit('error', a),
  warn: (...a) => emit('warn', a),
  info: (...a) => emit('info', a),
  debug: (...a) => emit('debug', a),
};

module.exports = logger;
