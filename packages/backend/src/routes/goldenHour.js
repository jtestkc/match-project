'use strict';

const express = require('express');
const goldenHour = require('../goldenHour');
const auth = require('../auth');

const router = express.Router();

router.get('/', (req, res) => {
  const state = goldenHour.getState();
  if (!state) return res.json({ active: false });
  res.json({ active: true, goldenHour: state });
});

router.post('/vote', auth.authMiddleware, (req, res) => {
  const { vote } = req.body;
  if (!vote) return res.status(400).json({ error: 'vote required (pass or fail)' });
  const result = goldenHour.vote(req.user.sub, vote);
  if (result.error) return res.status(400).json({ error: result.error });
  res.json(result.session);
});

module.exports = router;
