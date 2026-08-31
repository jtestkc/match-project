'use strict';

const logger = require('./logger');
const cognitive = require('./cognitive');

async function handleDeleteAccount(req, res) {
  try {
    const userId = req.user.sub;
    const { username } = req.user;

    cognitive.deleteProfileByUserId(userId);

    const auth = require('./auth');
    const key = username.toLowerCase();
    if (auth.users && auth.users.has(key)) {
      const record = auth.users.get(key);
      record.deletedAt = Date.now();
      auth.users.set(key, record);
    }

    logger.info('account deleted', { userId });
    res.json({ message: 'Account deleted successfully' });
  } catch (err) {
    logger.error('account deletion failed', { error: err.message });
    res.status(500).json({ error: 'Failed to delete account' });
  }
}

async function handleExportData(req, res) {
  try {
    const userId = req.user.sub;
    const { username } = req.user;

    const data = {
      exportedAt: new Date().toISOString(),
      user: { id: userId, username },
      cognitiveProfile: cognitive.getProfileByUserId(userId),
    };

    res.json({ data });
  } catch (err) {
    logger.error('data export failed', { error: err.message });
    res.status(500).json({ error: 'Failed to export data' });
  }
}

module.exports = { handleDeleteAccount, handleExportData };
