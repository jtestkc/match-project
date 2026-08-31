'use strict';

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('./db');
const logger = require('./logger');

const JWT_SECRET = process.env.JWT_SECRET || 'beat-match-dev-secret-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
const SALT_ROUNDS = 12;

function generateToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

function verifyToken(token) {
  try {
    return { valid: true, payload: jwt.verify(token, JWT_SECRET) };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}

function parseToken(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7);
}

function authMiddleware(req, res, next) {
  const token = parseToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Missing or malformed authorization header' });
  }
  const result = verifyToken(token);
  if (!result.valid) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
  req.user = result.payload;
  next();
}

async function handleRegister(req, res) {
  const { username, email, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }
  if (typeof username !== 'string' || username.length < 2 || username.length > 30 || !/^[\w\s.-]+$/.test(username)) {
    return res.status(400).json({ error: 'Invalid username (2-30 chars, letters/digits/underscores/dots)' });
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return res.status(400).json({ error: 'Password must be 8-128 characters' });
  }

  try {
    const existing = await db.query(
      'SELECT id FROM users WHERE username = $1 OR (email IS NOT NULL AND email = $2)',
      [username.toLowerCase(), email?.toLowerCase()]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Username or email already taken' });
    }

    const hash = await bcrypt.hash(password, SALT_ROUNDS);
    const result = await db.query(
      `INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3)
       RETURNING id, username, email, role, created_at`,
      [username, email || null, hash]
    );

    const user = result.rows[0];
    const token = generateToken({ sub: user.id, username: user.username, role: user.role });
    res.status(201).json({ token, user: { id: user.id, username: user.username, email: user.email, role: user.role } });
  } catch (err) {
    logger.error('register error', { error: err.message });
    res.status(500).json({ error: 'Registration failed' });
  }
}

async function handleLogin(req, res) {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }

  try {
    const result = await db.query(
      'SELECT id, username, email, password_hash, role FROM users WHERE username = $1',
      [username.toLowerCase()]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const record = result.rows[0];
    const match = await bcrypt.compare(password, record.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const token = generateToken({ sub: record.id, username: record.username, role: record.role });
    res.json({ token, user: { id: record.id, username: record.username, email: record.email, role: record.role } });
  } catch (err) {
    logger.error('login error', { error: err.message });
    res.status(500).json({ error: 'Login failed' });
  }
}

async function handleRefresh(req, res) {
  const token = generateToken({ sub: req.user.sub, username: req.user.username, role: req.user.role });
  res.json({ token });
}

async function handleMe(req, res) {
  try {
    const result = await db.query(
      'SELECT id, username, email, role, created_at FROM users WHERE id = $1',
      [req.user.sub]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    const user = result.rows[0];
    const isAdmin = user.role === 'admin';
    res.json({ user: { id: user.id, username: user.username, email: user.email, role: user.role, admin: isAdmin } });
  } catch (err) {
    logger.error('get me error', { error: err.message });
    res.status(500).json({ error: 'Failed to load user' });
  }
}

// Backward-compat: in-memory users map for old code that requires it
const users = new Map();

module.exports = {
  authMiddleware,
  handleRegister,
  handleLogin,
  handleRefresh,
  handleMe,
  generateToken,
  verifyToken,
  users,
};
