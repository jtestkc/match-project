'use strict';

const crypto = require('crypto');
const logger = require('./logger');
const store = require('./sessionStore');

const invites = new Map();
const INVITE_TTL_MS = 24 * 60 * 60 * 1000;

function generateCode() {
  return crypto.randomBytes(6).toString('base64url').slice(0, 8);
}

function createInvite(sessionId, createdBy) {
  const session = store.getSession(sessionId);
  if (!session) return null;

  const code = generateCode();
  const invite = {
    code,
    sessionId,
    createdBy: createdBy || null,
    createdAt: Date.now(),
    expiresAt: Date.now() + INVITE_TTL_MS,
    claimed: 0,
  };
  invites.set(code, invite);
  logger.info('invite created', { code, sessionId });
  return invite;
}

function resolveInvite(code) {
  const invite = invites.get(code);
  if (!invite) return null;
  if (Date.now() > invite.expiresAt) {
    invites.delete(code);
    return null;
  }
  const meta = store.getSessionMeta(invite.sessionId);
  if (!meta) {
    invites.delete(code);
    return null;
  }
  invite.claimed++;
  return { invite: { code, sessionId: invite.sessionId, expiresAt: invite.expiresAt }, space: meta };
}

function getInvite(code) {
  const invite = invites.get(code);
  if (!invite) return null;
  if (Date.now() > invite.expiresAt) {
    invites.delete(code);
    return null;
  }
  return { code, sessionId: invite.sessionId, claimed: invite.claimed, createdAt: invite.createdAt, expiresAt: invite.expiresAt };
}

function pruneExpired() {
  const now = Date.now();
  for (const [code, invite] of invites) {
    if (now > invite.expiresAt) invites.delete(code);
  }
}

module.exports = { createInvite, resolveInvite, getInvite, pruneExpired };
