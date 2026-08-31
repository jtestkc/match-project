'use strict';

const profiles = new Map();

const AXES = ['lyrical_melodic', 'curator_shuffle', 'nostalgic_futuristic', 'hifi_lofi', 'energy_ambient'];

function clamp(val) {
  return Math.max(-1, Math.min(1, Math.round(val * 10) / 10));
}

function validateScores(scores) {
  if (!scores || typeof scores !== 'object') return false;
  for (const axis of AXES) {
    if (typeof scores[axis] !== 'number' || scores[axis] < -1 || scores[axis] > 1) return false;
  }
  return true;
}

async function upsertProfile(req, res) {
  try {
    const { scores } = req.body;
    if (!validateScores(scores)) {
      return res.status(400).json({
        error: 'Invalid scores. Required axes: ' + AXES.join(', ') + ' (each -1 to 1, step 0.1)',
      });
    }
    const normalized = {};
    for (const axis of AXES) normalized[axis] = clamp(scores[axis]);

    const profile = {
      userId: req.user.sub,
      username: req.user.username,
      scores: normalized,
      sonicFingerprint: AXES.map(a => normalized[a]).join(','),
      updatedAt: Date.now(),
    };
    profiles.set(req.user.sub, profile);
    res.json({ profile: { ...profile, sonicFingerprint: undefined } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function getProfile(req, res) {
  const target = req.params.userId || req.user.sub;
  const profile = profiles.get(target);
  if (!profile) return res.status(404).json({ error: 'Profile not found' });
  res.json({ profile: { ...profile, sonicFingerprint: undefined } });
}

function getProfileByUserId(userId) {
  return profiles.get(userId) || null;
}

function getAllProfiles() {
  return Array.from(profiles.values());
}

function deleteProfileByUserId(userId) {
  return profiles.delete(userId);
}

module.exports = {
  AXES,
  upsertProfile,
  getProfile,
  getProfileByUserId,
  getAllProfiles,
  deleteProfileByUserId,
};
