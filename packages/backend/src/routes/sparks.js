'use strict';

const express = require('express');
const cognitive = require('../cognitive');
const sparkEngine = require('../sparkEngine');
const harmonicMatch = require('../harmonicMatch');
const auth = require('../auth');
const logger = require('../logger');

const router = express.Router();

router.use(auth.authMiddleware);

router.get('/quiz', (req, res) => {
  res.json({ axes: cognitive.AXES });
});

router.put('/quiz', cognitive.upsertProfile);

router.get('/quiz/:userId', cognitive.getProfile);

router.get('/matches', (req, res) => {
  const matches = harmonicMatch.findMatches(req.user.sub);
  res.json({ matches });
});

router.post('/find-match', (req, res) => {
  const { targetUserId } = req.body;
  if (!targetUserId) return res.status(400).json({ error: 'targetUserId required' });

  const targetProfile = cognitive.getProfileByUserId(targetUserId);
  if (!targetProfile) return res.status(404).json({ error: 'Target user has no cognitive profile' });

  const isMutual = harmonicMatch.mutualMatch(req.user.sub, targetUserId);
  const score = harmonicMatch.similarityScore(
    cognitive.getProfileByUserId(req.user.sub),
    targetProfile
  );

  res.json({
    targetUserId,
    similarity: Math.round(score * 1000) / 1000,
    isMutual,
  });
});

router.post('/create', (req, res) => {
  const { targetUserId } = req.body;
  if (!targetUserId) return res.status(400).json({ error: 'targetUserId required' });

  const userProfile = cognitive.getProfileByUserId(req.user.sub);
  const targetProfile = cognitive.getProfileByUserId(targetUserId);
  if (!userProfile || !targetProfile) {
    return res.status(400).json({ error: 'Both users need cognitive profiles' });
  }

  const spark = sparkEngine.createSpark(
    req.user.sub, req.user.username,
    targetUserId, targetProfile.username
  );
  logger.info('spark created via api', { sparkId: spark.id, users: [req.user.sub, targetUserId] });
  res.status(201).json({ spark: sparkEngine.getSparkState(spark.id, req.user.sub) });
});

router.get('/:id', (req, res) => {
  const state = sparkEngine.getSparkState(req.params.id, req.user.sub);
  if (!state) return res.status(404).json({ error: 'Spark not found' });
  res.json({ spark: state });
});

router.post('/:id/vibe', (req, res) => {
  const { emoji } = req.body;
  if (!emoji) return res.status(400).json({ error: 'emoji required' });
  const result = sparkEngine.submitVibeDrop(req.params.id, req.user.sub, emoji);
  if (result.error) return res.status(400).json({ error: result.error });
  res.json({ spark: sparkEngine.getSparkState(req.params.id, req.user.sub) });
});

router.post('/:id/decide', (req, res) => {
  const { decision } = req.body;
  if (!decision) return res.status(400).json({ error: 'decision required (extend or reject)' });
  const result = sparkEngine.submitDecision(req.params.id, req.user.sub, decision);
  if (result.error) return res.status(400).json({ error: result.error });
  res.json({ spark: sparkEngine.getSparkState(req.params.id, req.user.sub) });
});

module.exports = router;
