'use strict';

/**
 * HTTP routes: health probes, optional S3 upload, diagnostics, and the
 * YouTube API reverse proxy.
 */

const express = require('express');
const rateLimit = require('express-rate-limit');
const { initS3, upload, getSignedUrl, isS3Configured, BUCKET_NAME } = require('../s3-uploader');
const redis = require('./redis');
const logger = require('./logger');
const config = require('./config');
const store = require('./sessionStore');
const auth = require('./auth');
const { buildUserStats } = require('./stats');
const dmca = require('./dmca');
const sparksRouter = require('./routes/sparks');
const goldenHourRouter = require('./routes/goldenHour');
const songDrops = require('./songDrops');
const energy = require('./energy');
const invite = require('./invite');
const shareCards = require('./shareCards');
const leaderboard = require('./leaderboard');
const privacy = require('./privacy');
const moderation = require('./moderation');
const achievements = require('./achievements');
const friends = require('./friends');
const dailyChallenges = require('./dailyChallenges');
const notifications = require('./notifications');

function registerRoutes(app) {
  const apiLimiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.api,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later' },
  });
  const uploadLimiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.upload,
    message: { error: 'Too many uploads, please try again later' },
  });
  const diagLimiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.diag,
    message: { error: 'Too many diagnostic requests' },
  });
  const youtubeProxyLimiter = rateLimit({
    windowMs: config.rateLimit.youtubeWindowMs,
    max: config.rateLimit.youtube,
    message: { error: 'Too many YouTube requests, please slow down' },
  });

  app.use('/api/', apiLimiter);
  app.use('/api/upload', uploadLimiter);
  app.use('/api/diag', diagLimiter);
  app.use(config.youtube.proxyPath, youtubeProxyLimiter);

  app.get('/health', (req, res) => {
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      sessions: store.activeSessions.size,
      redis: redis.isConnected(),
    });
  });

  app.get('/ready', (req, res) => {
    // Ready if the process is up; Redis is optional but reported.
    res.json({ status: 'ready', redis: redis.isConnected() });
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: { error: 'Too many auth attempts, please try again later' },
  });

  app.post('/api/auth/register', authLimiter, auth.handleRegister);
  app.post('/api/auth/login', authLimiter, auth.handleLogin);
  app.post('/api/auth/refresh', auth.authMiddleware, auth.handleRefresh);
  app.get('/api/auth/me', auth.authMiddleware, auth.handleMe);
  app.delete('/api/auth/account', auth.authMiddleware, privacy.handleDeleteAccount);
  app.get('/api/auth/export', auth.authMiddleware, privacy.handleExportData);

  const dmcaLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 10,
    message: { error: 'Too many DMCA requests, please try again later' },
  });

  app.post('/api/dmca/takedown', dmcaLimiter, dmca.handleTakedown);
  app.post('/api/dmca/counter-notice', dmcaLimiter, dmca.handleCounterNotice);
  app.get('/api/dmca/notices', auth.authMiddleware, dmca.handleListNotices);
  app.get('/api/dmca/counter-notices', auth.authMiddleware, dmca.handleListCounterNotices);

  app.get('/api/spaces', (req, res) => {
    res.json({ spaces: store.getPublicSessionList() });
  });

  app.get('/api/spaces/:id', (req, res) => {
    const meta = store.getSessionMeta(req.params.id);
    if (!meta) return res.status(404).json({ error: 'Session not found' });
    res.json({ space: meta });
  });

  app.post('/api/spaces/:id/kick', auth.authMiddleware, (req, res) => {
    const { targetClientId } = req.body;
    if (!targetClientId) return res.status(400).json({ error: 'targetClientId required' });
    const meta = store.getSessionMeta(req.params.id);
    if (!meta) return res.status(404).json({ error: 'Session not found' });
    if (meta.host !== req.user.sub) return res.status(403).json({ error: 'Only host can kick users' });
    if (targetClientId === meta.host) return res.status(400).json({ error: 'Cannot kick the host' });
    const kicked = store.kickClient(req.params.id, targetClientId);
    if (!kicked) return res.status(404).json({ error: 'User not found in session' });
    logger.info('user kicked', { sessionId: req.params.id, targetClientId });
    res.json({ message: 'User kicked' });
  });

  app.post('/api/spaces/:id/mute', auth.authMiddleware, (req, res) => {
    const { targetClientId, muted } = req.body;
    if (!targetClientId || typeof muted !== 'boolean') return res.status(400).json({ error: 'targetClientId and muted (boolean) required' });
    const meta = store.getSessionMeta(req.params.id);
    if (!meta) return res.status(404).json({ error: 'Session not found' });
    if (meta.host !== req.user.sub) return res.status(403).json({ error: 'Only host can mute users' });
    store.setMuted(req.params.id, targetClientId, muted);
    logger.info('user muted', { sessionId: req.params.id, targetClientId, muted });
    res.json({ message: muted ? 'User muted' : 'User unmuted' });
  });

  app.use('/api/sparks', sparksRouter);
  app.use('/api/golden-hour', goldenHourRouter);

  app.post('/api/auth/verify-email', auth.authMiddleware, async (req, res) => {
    const { token } = req.body;
    if (!token) return res.status(400).json({ error: 'Verification token required' });
    const decoded = auth.verifyToken(token);
    if (!decoded.valid) return res.status(400).json({ error: 'Invalid or expired token' });
    if (decoded.payload.type !== 'email_verify') return res.status(400).json({ error: 'Invalid token type' });
    try {
      await require('./db').query('UPDATE users SET age_verified = true WHERE username = $1', [decoded.payload.username?.toLowerCase()]);
      res.json({ message: 'Email verified' });
    } catch { res.status(500).json({ error: 'Verification failed' }); }
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email required' });
    res.json({ message: 'If the email exists, a reset link has been sent (configure SMTP to enable)' });
  });

  app.post('/api/auth/reset-password', async (req, res) => {
    const { token, password } = req.body;
    if (!token || !password) return res.status(400).json({ error: 'Token and password required' });
    if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
    const decoded = auth.verifyToken(token);
    if (!decoded.valid || decoded.payload.type !== 'password_reset') return res.status(400).json({ error: 'Invalid or expired token' });
    try {
      const hash = await require('bcryptjs').hash(password, 12);
      await require('./db').query('UPDATE users SET password_hash = $1 WHERE username = $2', [hash, decoded.payload.username?.toLowerCase()]);
      res.json({ message: 'Password reset successful' });
    } catch { res.status(500).json({ error: 'Password reset failed' }); }
  });

  app.post('/api/notifications/register', auth.authMiddleware, (req, res) => {
    const { endpoint, keys } = req.body;
    if (!endpoint) return res.status(400).json({ error: 'Push endpoint required' });
    if (!req.user._notifications) req.user._notifications = [];
    req.user._notifications.push({ endpoint, keys, createdAt: Date.now() });
    res.json({ message: 'Push endpoint registered' });
  });

  app.get('/api/share/preview/:type/:id', (req, res) => {
    const { type, id } = req.params;
    const store = require('./sessionStore');
    const meta = store.getSessionMeta ? store.getSessionMeta(id) : null;
    if (!meta) return res.status(404).json({ error: 'Not found' });
    res.json({
      title: `Join ${meta.hostName || 'someone'} on BEAT-Match`,
      description: meta.videoTitle ? `Listening to ${meta.videoTitle}` : 'Listening together in perfect sync',
      image: meta.videoThumbnail || null,
      url: `${req.protocol}://${req.get('host')}/join?code=${id}`,
    });
  });

  app.post('/api/moderation/report', auth.authMiddleware, moderation.handleReport);
  app.post('/api/moderation/block', auth.authMiddleware, moderation.handleBlock);
  app.delete('/api/moderation/block/:userId', auth.authMiddleware, moderation.handleUnblock);
  app.get('/api/moderation/blocks', auth.authMiddleware, moderation.handleBlockList);

  // Vibe Energy economy (Sprint 1): song drop creation is gated behind
  // Vibe Energy.  POST /api/song-drops deducts DROP_SONG_COST before
  // delegating to songDrops.createDrop.
  app.post('/api/song-drops', auth.authMiddleware, async (req, res) => {
    await energy.handleDropSong(req, res);
  });
  app.get('/api/song-drops/:token', songDrops.handleClaimRoute);
  app.get('/api/song-drops/:token/status', songDrops.handleStatusRoute);

  // Vibe Energy economy (Sprint 1)
  app.get('/api/energy', auth.authMiddleware, energy.handleGetEnergy);
  app.post('/api/energy/recharge', auth.authMiddleware, energy.handleRecharge);
  app.get('/api/energy/streak', auth.authMiddleware, energy.handleStreak);
  app.post('/api/energy/drop-song', auth.authMiddleware, energy.handleDropSong);

  // Viral features
  app.post('/api/spaces/:id/invite', auth.authMiddleware, (req, res) => {
    const meta = store.getSessionMeta(req.params.id);
    if (!meta) return res.status(404).json({ error: 'Session not found' });
    const inv = invite.createInvite(req.params.id, req.user.sub);
    if (!inv) return res.status(500).json({ error: 'Failed to create invite' });
    res.status(201).json({ invite: { code: inv.code, sessionId: inv.sessionId, expiresAt: inv.expiresAt } });
  });

  app.get('/api/invite/:code', (req, res) => {
    const result = invite.resolveInvite(req.params.code);
    if (!result) return res.status(404).json({ error: 'Invite not found or expired' });
    leaderboard.trackEvent(leaderboard.EVENT_TYPES.INVITE_CLAIMED, { code: req.params.code, sessionId: result.invite.sessionId, createdBy: result.space.host });
    res.json(result);
  });

  app.get('/api/share/:type/:id', (req, res) => {
    const card = shareCards.getShareCard(req.params.type, req.params.id);
    if (!card) return res.status(404).json({ error: 'Share card not found' });
    res.json({ card });
  });

  app.get('/api/leaderboard', (req, res) => {
    const { type, period, limit } = req.query;
    const entries = leaderboard.getLeaderboard({ type, period, limit: limit ? parseInt(limit) : undefined });
    res.json({ leaderboard: entries });
  });

  app.post('/api/upload', upload.single('file'), async (req, res) => {
    if (!isS3Configured) {
      return res.status(501).json({ error: 'S3 Music Upload is not configured on this server. YouTube only mode is active.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    try {
      const signedUrl = await getSignedUrl(req.file.key);
      logger.info('upload succeeded', { key: req.file.key });
      res.json({
        success: true,
        url: signedUrl,
        key: req.file.key,
        filename: req.file.originalname,
        size: req.file.size,
        bucket: BUCKET_NAME,
      });
    } catch (error) {
      logger.error('upload failed', { error: error.message });
      res.status(500).json({ error: 'Failed to process uploaded file' });
    }
  });

  app.get('/api/diag', async (req, res) => {
    if (!isS3Configured) return res.json({ s3_enabled: false });
    res.json({ s3_enabled: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/admin/stats', auth.authMiddleware, async (req, res) => {
    const isAdmin = req.user.sub === 'admin' || req.user.role === 'admin';
    if (!isAdmin) return res.status(403).json({ error: 'Admin access required' });

    let totalUsers = 0, totalSparks = 0;
    try {
      const u = await require('./db').query('SELECT COUNT(*) FROM users');
      totalUsers = parseInt(u.rows[0].count);
    } catch {}
    try {
      const s = await require('./db').query('SELECT COUNT(*) FROM matches');
      totalSparks = parseInt(s.rows[0].count);
    } catch {}

    const totalSessions = require('./sessionStore').activeSessions.size;
    const activeSessions = Array.from(require('./sessionStore').activeSessions.values())
      .filter(s => Date.now() - s.lastSyncTime < 3600000).length;
    const totalReports = require('./moderation').reports?.size || 0;
    const totalBlocks = require('./moderation').blocks?.size || 0;

    const recentActivity = [];
    try {
      const lb = require('./leaderboard');
      if (lb.events) {
        for (let i = Math.max(0, lb.events.length - 15); i < lb.events.length; i++) {
          const e = lb.events[i];
          if (e) recentActivity.push({ type: e.type, timestamp: e.timestamp, details: e.data });
        }
        recentActivity.reverse();
      }
    } catch {}

    res.json({
      stats: { totalUsers, activeUsers: totalSessions, totalSpaces: totalSessions, activeSpaces: activeSessions, totalSparks, totalReports, totalBlocks },
      recentActivity,
    });
  });

  // Auth-scoped profile stats for the signed-in user. Uses `req.user.sub`
  // (the user's UUID issued by auth.js), so a client can only ever read its own
  // stats and cannot enumerate other users' activity (no IDOR).
  app.get('/api/users/me/stats', auth.authMiddleware, async (req, res) => {
    try {
      const userId = req.user.sub;
      const [matchesRes, sessionsRes, datesRes] = await Promise.all([
        require('./db').query(
          'SELECT COUNT(*)::int AS count FROM matches WHERE user_a_id = $1 OR user_b_id = $1',
          [userId]
        ),
        require('./db').query(
          'SELECT COUNT(DISTINCT space_id)::int AS count FROM space_participants WHERE user_id = $1',
          [userId]
        ),
        require('./db').query(
          'SELECT created_at FROM matches WHERE user_a_id = $1 OR user_b_id = $1 ORDER BY created_at DESC',
          [userId]
        ),
      ]);
      const stats = buildUserStats({
        matchesCount: matchesRes.rows[0]?.count ?? 0,
        sessionsCount: sessionsRes.rows[0]?.count ?? 0,
        matchDates: datesRes.rows.map((r) => r.created_at),
      });
      res.json({ stats });
    } catch (err) {
      logger.error('user stats error', { error: err.message });
      res.status(500).json({ error: 'Failed to load stats' });
    }
  });

  // User profile endpoint for frontend integration
  // Returns the authenticated user's profile data including Vibe Energy state
  app.get('/api/user/profile', auth.authMiddleware, async (req, res) => {
    try {
      const userId = req.user.sub;
      const result = await require('./db').query(
        'SELECT id, username, email, bio, created_at, vibe_energy, last_recharge FROM users WHERE id = $1',
        [userId]
      );
      
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      const user = result.rows[0];
      res.json({
        id: user.id,
        username: user.username,
        email: user.email,
        bio: user.bio,
        created_at: user.created_at,
        vibe_energy: user.vibe_energy,
        max_energy: 100,
        last_recharge: user.last_recharge,
      });
    } catch (err) {
      logger.error('user profile error', { error: err.message });
      res.status(500).json({ error: 'Failed to load profile' });
    }
  });

  // Achievement System routes
  app.get('/api/achievements', auth.authMiddleware, (req, res) => {
    const userAchievements = achievements.getUserAchievements(req.user.sub);
    res.json({ achievements: userAchievements });
  });

  app.get('/api/achievements/:id', auth.authMiddleware, (req, res) => {
    const detail = achievements.ACHIEVEMENTS.find(a => a.id === req.params.id);
    if (!detail) return res.status(404).json({ error: 'Achievement not found' });
    const unlocked = achievements.hasAchieved(req.user.sub, req.params.id);
    res.json({ achievement: { ...detail, unlocked, unlockedAt: unlocked ? 'earlier' : null } });
  });

  app.get('/api/achievements/stats', auth.authMiddleware, (req, res) => {
    res.json({
      total: achievements.ACHIEVEMENTS.length,
      unlocked: achievements.getAchievementCount(req.user.sub),
      achievements: achievements.getUserAchievements(req.user.sub),
    });
  });

  // Friend System routes
  app.get('/api/friends', auth.authMiddleware, (req, res) => {
    const friendIds = friends.getFriends(req.user.sub);
    res.json({ friends: friendIds });
  });

  app.get('/api/friends/requests', auth.authMiddleware, (req, res) => {
    const pending = friends.getPendingRequests(req.user.sub);
    res.json({ requests: pending });
  });

  app.post('/api/friends/requests', auth.authMiddleware, (req, res) => {
    const { targetUserId } = req.body;
    if (!targetUserId) return res.status(400).json({ error: 'targetUserId required' });
    const result = friends.sendFriendRequest(req.user.sub, targetUserId);
    if (result.error) return res.status(400).json({ error: result.error });
    // Send notification to recipient
    notifications.notifyFriendRequest(targetUserId, req.user.username);
    res.json({ success: true, message: result.message });
  });

  app.post('/api/friends/accept/:id', auth.authMiddleware, (req, res) => {
    const result = friends.acceptFriendRequest(req.user.sub, req.params.id);
    if (result.error) return res.status(400).json({ error: result.error });
    // Send notification to requester
    notifications.notifyFriendAccepted(req.params.id, req.user.username);
    res.json(result);
  });

  app.delete('/api/friends/:id', auth.authMiddleware, (req, res) => {
    const result = friends.removeFriend(req.user.sub, req.params.id);
    res.json(result);
  });

  // Daily Challenges routes
  app.get('/api/challenges/daily', auth.authMiddleware, (req, res) => {
    const challenges = dailyChallenges.getTodaysChallenges(req.user.sub);
    const streak = dailyChallenges.getChallengeStreak(req.user.sub);
    res.json({ challenges, streak });
  });

  // Notification routes
  app.get('/api/notifications', auth.authMiddleware, (req, res) => {
    const { unreadOnly, limit } = req.query;
    const userNotifications = notifications.getNotifications(
      req.user.sub,
      { unreadOnly: unreadOnly === 'true', limit: limit ? parseInt(limit) : undefined }
    );
    res.json({ notifications: userNotifications });
  });

  app.post('/api/notifications/read', auth.authMiddleware, (req, res) => {
    const { ids } = req.body;
    notifications.markAsRead(req.user.sub, ids);
    res.json({ success: true });
  });

  app.post('/api/notifications/register', auth.authMiddleware, (req, res) => {
    const { endpoint, keys } = req.body;
    if (!endpoint) return res.status(400).json({ error: 'Push endpoint required' });
    notifications.registerPushSubscription(req.user.sub, { endpoint, keys });
    res.json({ success: true });
  });

  app.use(config.youtube.proxyPath, async (req, res) => {
    try {
      const targetUrl = `${config.youtube.apiUrl}${req.originalUrl}`;
      const response = await fetch(targetUrl, { headers: { Accept: 'application/json' } });
      const data = await response.json();
      res.status(response.status).json(data);
    } catch (error) {
      logger.error('yt-api proxy error', { error: error.message });
      res.status(502).json({ error: 'YouTube service unavailable' });
    }
  });
}

module.exports = { registerRoutes, initS3 };
