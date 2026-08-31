'use strict';

const crypto = require('crypto');
const logger = require('./logger');
const leaderboard = require('./leaderboard');

const drops = new Map();
const CLAIM_TTL_MS = 24 * 60 * 60 * 1000;

function generateToken() {
  return crypto.randomBytes(4).toString('hex');
}

async function createDrop(req, res) {
  try {
    const { videoId, title, message } = req.body;
    if (!videoId) return res.status(400).json({ error: 'videoId required' });

    const token = generateToken();
    const drop = {
      token,
      videoId: String(videoId).slice(0, 100),
      title: title ? String(title).slice(0, 200) : 'Unknown',
      message: message ? String(message).slice(0, 500) : null,
      fromUser: req.user ? req.user.username : 'Anonymous',
      fromUserId: req.user ? req.user.sub : null,
      claimed: false,
      claimedBy: null,
      createdAt: Date.now(),
    };
    drops.set(token, drop);
    logger.info('song drop created', { token, videoId });
    res.status(201).json({ drop: { token, videoId: drop.videoId, title: drop.title, message: drop.message, fromUser: drop.fromUser } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function claimDrop(req, res) {
  try {
    const { token } = req.params;
    const drop = drops.get(token);
    if (!drop) return res.status(404).json({ error: 'Drop not found or expired' });
    if (drop.claimed) return res.status(410).json({ error: 'Drop already claimed' });
    if (Date.now() - drop.createdAt > CLAIM_TTL_MS) {
      drops.delete(token);
      return res.status(410).json({ error: 'Drop expired' });
    }

    drop.claimed = true;
    drop.claimedBy = req.user ? req.user.sub : null;
    leaderboard.trackEvent(leaderboard.EVENT_TYPES.SONG_DROP_CLAIMED, { token: drop.token, videoId: drop.videoId, fromUser: drop.fromUserId });

    res.json({
      videoId: drop.videoId,
      title: drop.title,
      message: drop.message,
      fromUser: drop.fromUser,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

function getDropStatus(token) {
  const drop = drops.get(token);
  if (!drop) return null;
  return {
    token: drop.token,
    claimed: drop.claimed,
    createdAt: drop.createdAt,
    expiresAt: drop.createdAt + CLAIM_TTL_MS,
  };
}

async function handleCreateRoute(req, res) {
  await createDrop(req, res);
}

async function handleClaimRoute(req, res) {
  await claimDrop(req, res);
}

function handleStatusRoute(req, res) {
  const status = getDropStatus(req.params.token);
  if (!status) return res.status(404).json({ error: 'Drop not found' });
  res.json({ drop: status });
}

module.exports = {
  createDrop,
  claimDrop,
  getDrop,
  getDropStatus,
  handleCreateRoute,
  handleClaimRoute,
  handleStatusRoute,
};

function getDrop(token) {
  return drops.get(token) || null;
}
