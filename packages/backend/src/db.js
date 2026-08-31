'use strict';

const { Pool } = require('pg');
const logger = require('./logger');

const pool = new Pool({
  host: process.env.PGHOST || 'localhost',
  port: parseInt(process.env.PGPORT || '5432'),
  database: process.env.PGDATABASE || 'beatmatch',
  user: process.env.PGUSER || 'beatmatch',
  password: process.env.PGPASSWORD || '',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  logger.error('postgres pool error', { error: err.message });
});

async function query(text, params) {
  const start = Date.now();
  const result = await pool.query(text, params);
  logger.debug('pg query', { text: text.slice(0, 80), duration: Date.now() - start, rows: result.rowCount });
  return result;
}

async function initDb() {
  const sql = `
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      username VARCHAR(50) UNIQUE NOT NULL,
      email VARCHAR(255) UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role VARCHAR(20) DEFAULT 'user',
      age_verified BOOLEAN DEFAULT false,
      voice_intro_url TEXT,
      sonic_fingerprint JSONB,
      vibe_energy INTEGER NOT NULL DEFAULT 100,
      last_recharge TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    -- Vibe Energy economy migrations (Sprint 1)
    -- These are safe to re-run: IF NOT EXISTS guards make them idempotent.
    ALTER TABLE users ADD COLUMN IF NOT EXISTS vibe_energy INTEGER NOT NULL DEFAULT 100;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS last_recharge TIMESTAMPTZ NOT NULL DEFAULT NOW();
    -- Backfill any rows that somehow got a NULL (shouldn't happen with DEFAULT, but safety-first)
    UPDATE users SET vibe_energy = 100 WHERE vibe_energy IS NULL;
    UPDATE users SET last_recharge = NOW() WHERE last_recharge IS NULL;

    CREATE TABLE IF NOT EXISTS cognitive_profiles (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      lyrical_melodic REAL DEFAULT 0,
      curator_shuffle REAL DEFAULT 0,
      nostalgic_futuristic REAL DEFAULT 0,
      hifi_lofi REAL DEFAULT 0,
      energy_ambient REAL DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(user_id)
    );

    CREATE TABLE IF NOT EXISTS matches (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_a_id UUID REFERENCES users(id) ON DELETE CASCADE,
      user_b_id UUID REFERENCES users(id) ON DELETE CASCADE,
      status VARCHAR(20) DEFAULT 'pending',
      harmony_print JSONB,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      extended BOOLEAN DEFAULT false
    );

    CREATE TABLE IF NOT EXISTS messages (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      sender_id UUID REFERENCES users(id) ON DELETE CASCADE,
      receiver_id UUID REFERENCES users(id) ON DELETE CASCADE,
      match_id UUID REFERENCES matches(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      message_type VARCHAR(20) DEFAULT 'text',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS spaces (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      host_id UUID REFERENCES users(id) ON DELETE SET NULL,
      name VARCHAR(255) NOT NULL,
      is_listening BOOLEAN DEFAULT true,
      is_golden_hour BOOLEAN DEFAULT false,
      song_id VARCHAR(50),
      started_at TIMESTAMPTZ DEFAULT NOW(),
      ended_at TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS space_participants (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      space_id UUID REFERENCES spaces(id) ON DELETE CASCADE,
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      role VARCHAR(20) DEFAULT 'listener',
      joined_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(space_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS golden_hour_votes (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      space_id UUID REFERENCES spaces(id) ON DELETE CASCADE,
      vote BOOLEAN NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(user_id, space_id)
    );

    CREATE TABLE IF NOT EXISTS songs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      youtube_id VARCHAR(50) UNIQUE NOT NULL,
      title VARCHAR(255),
      artist VARCHAR(255),
      duration_seconds INTEGER,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS dmca_log (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      case_id VARCHAR(50) UNIQUE NOT NULL,
      status VARCHAR(30) DEFAULT 'received',
      infringing_url TEXT NOT NULL,
      complainant_name VARCHAR(255) NOT NULL,
      complainant_email VARCHAR(255) NOT NULL,
      received_at TIMESTAMPTZ DEFAULT NOW(),
      resolved_at TIMESTAMPTZ
    );
  `;

  await query(sql);
  logger.info('database schema initialized', { vibe_energy_columns: true });
}

module.exports = { pool, query, initDb };
