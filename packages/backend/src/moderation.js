'use strict';

const crypto = require('crypto');
const logger = require('./logger');

const reports = new Map();
const blocks = new Map();

const VALID_REPORT_TYPES = ['user', 'message', 'spark', 'space'];

function handleReport(req, res) {
  const { targetId, type, reason } = req.body;
  if (!targetId || !type || !reason) {
    return res.status(400).json({ error: 'targetId, type, and reason required' });
  }
  if (!VALID_REPORT_TYPES.includes(type)) {
    return res.status(400).json({ error: 'Invalid report type. Must be: ' + VALID_REPORT_TYPES.join(', ') });
  }
  if (typeof reason !== 'string' || reason.length < 10 || reason.length > 500) {
    return res.status(400).json({ error: 'Reason must be 10-500 characters' });
  }
  if (targetId === req.user.sub) {
    return res.status(400).json({ error: 'Cannot report yourself' });
  }

  const report = {
    id: crypto.randomUUID(),
    reporterId: req.user.sub,
    targetId,
    type,
    reason,
    createdAt: Date.now(),
  };
  reports.set(report.id, report);
  logger.info('report filed', { reportId: report.id, type, targetId });
  res.status(201).json({ report: { id: report.id, type, targetId, createdAt: report.createdAt } });
}

function handleBlock(req, res) {
  const { targetId } = req.body;
  if (!targetId) return res.status(400).json({ error: 'targetId required' });
  if (targetId === req.user.sub) return res.status(400).json({ error: 'Cannot block yourself' });

  if (!blocks.has(req.user.sub)) blocks.set(req.user.sub, new Set());
  blocks.get(req.user.sub).add(targetId);
  logger.info('user blocked', { blockerId: req.user.sub, targetId });
  res.json({ message: 'User blocked' });
}

function handleUnblock(req, res) {
  const { userId } = req.params;
  if (!userId) return res.status(400).json({ error: 'userId required' });

  const userBlocks = blocks.get(req.user.sub);
  if (!userBlocks || !userBlocks.has(userId)) {
    return res.status(404).json({ error: 'User not in block list' });
  }
  userBlocks.delete(userId);
  if (userBlocks.size === 0) blocks.delete(req.user.sub);
  logger.info('user unblocked', { blockerId: req.user.sub, targetId: userId });
  res.json({ message: 'User unblocked' });
}

function handleBlockList(req, res) {
  const userBlocks = blocks.get(req.user.sub);
  const list = userBlocks ? Array.from(userBlocks) : [];
  res.json({ blocks: list });
}

function isBlocked(blockerId, targetId) {
  const userBlocks = blocks.get(blockerId);
  return userBlocks ? userBlocks.has(targetId) : false;
}

module.exports = {
  handleReport,
  handleBlock,
  handleUnblock,
  handleBlockList,
  isBlocked,
  reports,
  blocks,
};
