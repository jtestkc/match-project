'use strict';

// In-memory fake of src/db.js for hermetic integration tests.
//
// Replicates the `users` table contract defined by initDb() in src/db.js:
//   id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
//   username VARCHAR(50) UNIQUE NOT NULL,
//   email VARCHAR(255) UNIQUE,
//   password_hash VARCHAR(255) NOT NULL,
//   role VARCHAR(20) DEFAULT 'user',
//   created_at TIMESTAMPTZ DEFAULT NOW()
//
// Only the query surface used by auth.js (register/login/me) is implemented;
// unknown queries resolve to `{ rows: [], rowCount: 0 }` so routes that
// swallow db errors keep degrading gracefully.

let users = [];
let seq = 0;

function makeId() {
  seq += 1;
  return `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`;
}

async function query(text, params = []) {
  const trimmed = text.trim().replace(/\s+/g, ' ');

  // auth.handleRegister existence check:
  // SELECT id FROM users WHERE username = $1 OR (email IS NOT NULL AND email = $2)
  if (trimmed.startsWith('SELECT id FROM users WHERE username')) {
    const [username, email] = params;
    const match = users.find(
      (u) => u.username === username || (u.email != null && u.email === email)
    );
    return { rows: match ? [{ id: match.id }] : [], rowCount: match ? 1 : 0 };
  }

  // auth.handleRegister insert:
  // INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3)
  // RETURNING id, username, email, role, created_at
  if (trimmed.startsWith('INSERT INTO users')) {
    const [username, email, passwordHash] = params;
    const user = {
      id: makeId(),
      username,
      email: email || null,
      password_hash: passwordHash,
      role: 'user',
      created_at: new Date().toISOString(),
    };
    users.push(user);
    return {
      rows: [{
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        created_at: user.created_at,
      }],
      rowCount: 1,
    };
  }

  // auth.handleLogin:
  // SELECT id, username, email, password_hash, role FROM users WHERE username = $1
  if (trimmed.startsWith('SELECT id, username, email, password_hash, role FROM users')) {
    const [username] = params;
    const user = users.find((u) => u.username === username);
    return user ? { rows: [user], rowCount: 1 } : { rows: [], rowCount: 0 };
  }

  // auth.handleMe:
  // SELECT id, username, email, role, created_at FROM users WHERE id = $1
  if (trimmed.startsWith('SELECT id, username, email, role, created_at FROM users')) {
    const [id] = params;
    const user = users.find((u) => u.id === id);
    return user
      ? { rows: [{ id: user.id, username: user.username, email: user.email, role: user.role, created_at: user.created_at }], rowCount: 1 }
      : { rows: [], rowCount: 0 };
  }

  // stats route: SELECT created_at FROM matches WHERE user_a_id = $1 OR user_b_id = $1 ORDER BY created_at DESC
  if (trimmed.startsWith('SELECT created_at FROM matches')) {
    const [id] = params;
    if (!users.find((u) => u.id === id)) return { rows: [], rowCount: 0 };
    // Three consecutive UTC days ending "today" so the streak math yields 3.
    const now = Date.now();
    const dates = [new Date(now), new Date(now - 86400000), new Date(now - 2 * 86400000)];
    return { rows: dates.map((d) => ({ created_at: d })), rowCount: 3 };
  }

  // stats route: SELECT COUNT(*)::int AS count FROM matches WHERE user_a_id = $1 OR user_b_id = $1
  if (trimmed.startsWith('SELECT COUNT(*)::int AS count FROM matches')) {
    const [id] = params;
    return users.find((u) => u.id === id) ? { rows: [{ count: 3 }], rowCount: 1 } : { rows: [], rowCount: 0 };
  }

  // stats route: SELECT COUNT(DISTINCT space_id)::int AS count FROM space_participants WHERE user_id = $1
  if (trimmed.startsWith('SELECT COUNT(DISTINCT space_id)::int AS count FROM space_participants')) {
    const [id] = params;
    return users.find((u) => u.id === id) ? { rows: [{ count: 2 }], rowCount: 1 } : { rows: [], rowCount: 0 };
  }

  return { rows: [], rowCount: 0 };
}

function initDb() {
  return Promise.resolve();
}

function __reset() {
  users = [];
  seq = 0;
}

module.exports = { pool: {}, query, initDb, __reset };
