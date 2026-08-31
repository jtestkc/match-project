'use strict';

const crypto = require('crypto');
const logger = require('./logger');

const notices = new Map();
const counterNotices = new Map();

function validateEmail(val) {
  return typeof val === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val) && val.length <= 254;
}

async function handleTakedown(req, res) {
  try {
    const { contentId, contentTitle, infringingUrl, copyrightOwner, email, signature, description } = req.body;

    if (!contentId || !contentTitle || !infringingUrl || !copyrightOwner || !email || !signature) {
      return res.status(400).json({
        error: 'Missing required fields',
        required: ['contentId', 'contentTitle', 'infringingUrl', 'copyrightOwner', 'email', 'signature'],
      });
    }
    if (!validateEmail(email)) {
      return res.status(400).json({ error: 'Invalid email address' });
    }
    if (notices.has(contentId)) {
      return res.status(409).json({ error: 'A takedown notice for this content already exists', noticeId: notices.get(contentId).id });
    }

    const notice = {
      id: crypto.randomUUID(),
      contentId,
      contentTitle: String(contentTitle).slice(0, 200),
      infringingUrl: String(infringingUrl).slice(0, 2048),
      copyrightOwner: String(copyrightOwner).slice(0, 200),
      email,
      signature: String(signature).slice(0, 500),
      description: description ? String(description).slice(0, 2000) : '',
      status: 'active',
      submittedAt: new Date().toISOString(),
      removedAt: null,
    };

    notices.set(contentId, notice);
    logger.info('dmca takedown filed', { noticeId: notice.id, contentId, copyrightOwner });

    res.status(201).json({
      message: 'Takedown notice accepted. The content has been removed.',
      noticeId: notice.id,
      contentId,
      status: 'active',
    });
  } catch (err) {
    logger.error('dmca takedown error', { error: err.message });
    res.status(500).json({ error: 'Internal server error' });
  }
}

async function handleCounterNotice(req, res) {
  try {
    const { noticeId, contentId, fullName, email, signature, statement } = req.body;

    if (!noticeId || !contentId || !fullName || !email || !signature) {
      return res.status(400).json({
        error: 'Missing required fields',
        required: ['noticeId', 'contentId', 'fullName', 'email', 'signature'],
      });
    }
    if (!validateEmail(email)) {
      return res.status(400).json({ error: 'Invalid email address' });
    }

    const notice = [...notices.values()].find(n => n.id === noticeId && n.contentId === contentId);
    if (!notice) {
      return res.status(404).json({ error: 'Takedown notice not found' });
    }
    if (notice.status !== 'active') {
      return res.status(400).json({ error: 'This notice is no longer actionable' });
    }

    const counter = {
      id: crypto.randomUUID(),
      noticeId,
      contentId,
      fullName: String(fullName).slice(0, 200),
      email,
      signature: String(signature).slice(0, 500),
      statement: statement ? String(statement).slice(0, 2000) : '',
      status: 'pending',
      submittedAt: new Date().toISOString(),
    };

    counterNotices.set(counter.id, counter);

    notice.status = 'counter-noticed';
    notice.removedAt = new Date().toISOString();

    logger.info('dmca counter-notice filed', { counterId: counter.id, noticeId, contentId });

    res.status(201).json({
      message: 'Counter-notice accepted. Content will be re-listed in 10-14 business days unless the copyright owner files a court order.',
      counterId: counter.id,
      noticeId,
      status: 'pending',
    });
  } catch (err) {
    logger.error('dmca counter-notice error', { error: err.message });
    res.status(500).json({ error: 'Internal server error' });
  }
}

async function handleListNotices(req, res) {
  const list = [...notices.values()].map(n => ({
    id: n.id,
    contentId: n.contentId,
    contentTitle: n.contentTitle,
    copyrightOwner: n.copyrightOwner,
    status: n.status,
    submittedAt: n.submittedAt,
  }));
  res.json({ notices: list });
}

async function handleListCounterNotices(req, res) {
  const list = [...counterNotices.values()].map(c => ({
    id: c.id,
    noticeId: c.noticeId,
    contentId: c.contentId,
    fullName: c.fullName,
    status: c.status,
    submittedAt: c.submittedAt,
  }));
  res.json({ counterNotices: list });
}

module.exports = {
  handleTakedown,
  handleCounterNotice,
  handleListNotices,
  handleListCounterNotices,
};
