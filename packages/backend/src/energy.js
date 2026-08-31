'use strict';

/**
 * Vibe Energy Economy
 *
 * Manages the per-user Vibe Energy currency used to gate song drops and
 * other social actions. Energy recharges passively over time: a user who
 * spends their last point will take a full recharge cycle to fill back up.
 *
 * Design follows the same in-memory-first + PostgreSQL-durability pattern
 * used across the codebase (songDrops.js, sparkEngine.js, leaderboard.js),
 * so the module degrades gracefully when Postgres is unavailable.
 */

const logger = require('./logger');
const songDrops = require('./songDrops');

// Lazy-require db to avoid hard failure when Postgres is not initialized
// (e.g. during unit tests or cold starts).  DB calls are wrapped in
// try/catch in every function that uses it.
function dbQuery(text, params) {
  return require('./db').query(text, params);
}

/* ---- Economy Constants ---- */

const MAX_ENERGY = 100;
const FULL_RECHARGE_MS = 60 * 60 * 1000; // 60 minutes to fully recharge from 0
const RECHARGE_RATE_PER_MS = MAX_ENERGY / FULL_RECHARGE_MS; // energy per ms
const DROP_SONG_COST = 10;

/* ---- Dark Psychology Enhancements ---- */
const ENERGY_DECAY_ENABLED = true;
const DECAY_THRESHOLD_MS = 24 * 60 * 60 * 1000; // 24 hours before decay starts
const DECAY_RATE_PER_HOUR = 2; // lose 2 energy per hour of inactivity after threshold
const STREAK_BONUS_THRESHOLD = 3; // consecutive days required for bonus
const STREAK_BONUS_ENERGY = 5; // bonus energy per qualifying day
const INACTIVITY_WARNING_HOURS = 12; // warn users before energy starts decaying

/* ---- In-memory Cache ---- */

/** Map: userId -> { energy: number, lastRecharge: number(ms epoch) } */
const energyCache = new Map();

/**
 * Compute how much time-based recharge has accrued since `lastRecharge`.
 * Caps at MAX_ENERGY so users never exceed the ceiling through passive regen.
 */
function computeRecharged(energy, lastRecharge, now) {
  const elapsed = now - lastRecharge;
  if (elapsed <= 0 || energy >= MAX_ENERGY) return energy;
  const gained = elapsed * RECHARGE_RATE_PER_MS;
  return Math.min(MAX_ENERGY, energy + gained);
}
  try {
    const result = await dbQuery(
      'SELECT last_active_date, consecutive_days FROM users WHERE id = $1',
      [userId]
    );
    if (result.rows.length > 0) {
      return {
        lastActiveDate: result.rows[0].last_active_date,
        consecutiveDays: parseInt(result.rows[0].consecutive_days) || 0
      };
    }
  } catch (err) {
    logger.debug('streak data read failed', { userId, error: err.message });
  }
  return { lastActiveDate: null, consecutiveDays: 0 };
}

/**
 * Update user streak data based on daily activity.
 * Implements the dark psychology principle of commitment and consistency.
 */
async function updateStreak(userId) {
  const now = new Date();
  const today = now.toISOString().split('T')[0]; // YYYY-MM-DD format
  
  const streakData = await getStreakData(userId);
  
  let consecutiveDays = 0;
  if (streakData.lastActiveDate === today) {
    // Already active today, no change
    return { consecutiveDays: streakData.consecutiveDays, streakBonus: 0 };
  }
  
  if (streakData.lastActiveDate) {
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    if (streakData.lastActiveDate === yesterday) {
      // Consecutive day
      consecutiveDays = streakData.consecutiveDays + 1;
    } else {
      // Streak broken
      consecutiveDays = 1;
    }
  } else {
    // First day
    consecutiveDays = 1;
  }
  
  // Persist streak data
  try {
    await dbQuery(
      'UPDATE users SET last_active_date = $1, consecutive_days = $2 WHERE id = $3',
      [today, consecutiveDays, userId]
    );
  } catch (err) {
    logger.debug('streak update failed', { userId, error: err.message });
  }
  
  // Calculate streak bonus
  let streakBonus = 0;
  if (consecutiveDays >= STREAK_BONUS_THRESHOLD) {
    streakBonus = STREAK_BONUS_ENERGY;
  }
  
  // Apply bonus energy if earned
  if (streakBonus > 0) {
    const currentState = await getEnergy(userId);
    const newEnergy = Math.min(MAX_ENERGY, currentState.energy + streakBonus);
    if (newEnergy !== currentState.energy) {
      const bonusNow = Date.now();
      await persistEnergy(userId, newEnergy, bonusNow);
      logger.info('streak bonus awarded', { userId, consecutiveDays, streakBonus, newEnergy });
      return { consecutiveDays, streakBonus, newEnergy };
    }
  }
  
  return { consecutiveDays, streakBonus };
}

/**
 * Get streak milestone messages to trigger dopamine responses.
 */
function getStreakMilestoneMessage(consecutiveDays) {
  if (consecutiveDays === 3) return "🔥 3-Day Streak! Keep the flame burning!";
  if (consecutiveDays === 5) return "⚡ 5-Day Vibe Master! You're on fire!";
  if (consecutiveDays === 7) return "💎 Week Club! Your dedication is rare!";
  if (consecutiveDays === 10) return "🏆 Legend Status! 10 days of pure vibes!";
  if (consecutiveDays === 14) return "🌟 Vibe Royalty! 2 weeks of unstoppable energy!";
  if (consecutiveDays === 21) return "🚀 Momentum Machine! 3 weeks of pure dedication!";
  if (consecutiveDays === 30) return "👑 Month Master! You've achieved Vibe Enlightenment!";
  if (consecutiveDays % 10 === 0) return `🎉 ${consecutiveDays}-Day Legend! The vibe community salutes you!`;
  return null;
}

/**
 * Return the full energy state object for a user, applying time-based
 * recharge on the fly. Reads from DB first (authoritative), falls back
 * to in-memory cache, then to a fresh-max defaults for brand-new users.
 *
 * @param {string} userId - The user's UUID from the JWT `sub` claim.
 * @returns {Promise<EnergyState>}
 */
async function getEnergy(userId) {
  const now = Date.now();

  // 1. Try the database (authoritative source of truth)
  try {
    const result = await dbQuery(
      'SELECT vibe_energy, last_recharge FROM users WHERE id = $1',
      [userId]
    );
    if (result.rows.length > 0) {
      const row = result.rows[0];
      const lastRecharge = new Date(row.last_recharge).getTime();
      const rawEnergy = row.vibe_energy || 0;
      const rechargedEnergy = computeRecharged(rawEnergy, lastRecharge, now);

      // Sync cache with DB state
      energyCache.set(userId, { energy: Math.floor(rechargedEnergy), lastRecharge });

      return buildState(rechargedEnergy, lastRecharge, now);
    }
  } catch (err) {
    logger.debug('energy db read failed, falling back to cache', { userId, error: err.message });
  }

  // 2. Fall back to in-memory cache
  const cached = energyCache.get(userId);
  if (cached) {
    const rechargedEnergy = computeRecharged(cached.energy, cached.lastRecharge, now);
    return buildState(rechargedEnergy, cached.lastRecharge, now);
  }

  // 3. Brand-new user — full energy
  return buildState(MAX_ENERGY, now, now);
}

/**
 * Persist a user's energy state to DB (if available) and update the cache.
 */
async function persistEnergy(userId, energy, lastRecharge) {
  energyCache.set(userId, { energy: Math.floor(energy), lastRecharge });
  try {
    await dbQuery(
      'UPDATE users SET vibe_energy = $1, last_recharge = $2 WHERE id = $3',
      [Math.floor(energy), new Date(lastRecharge).toISOString(), userId]
    );
  } catch (err) {
    logger.debug('energy db write failed', { userId, error: err.message });
  }
}

function buildState(energy, lastRecharge, now) {
  energy = Math.min(MAX_ENERGY, Math.max(0, Math.floor(energy)));
  const remainingMs = Math.max(0, FULL_RECHARGE_MS - (now - lastRecharge));
  const isFull = energy >= MAX_ENERGY;

  // Dark Psychology: Energy Decay After Inactivity
  let decayedEnergy = energy;
  let decayNotice = null;
  if (ENERGY_DECAY_ENABLED) {
    const inactiveMs = now - lastRecharge;
    if (inactiveMs > DECAY_THRESHOLD_MS) {
      const decayHours = (inactiveMs - DECAY_THRESHOLD_MS) / (60 * 60 * 1000);
      const decayAmount = Math.floor(decayHours * DECAY_RATE_PER_HOUR);
      decayedEnergy = Math.max(0, energy - decayAmount);
      decayedEnergy = Math.min(MAX_ENERGY, Math.floor(decayedEnergy)); // Apply decay
      
      if (decayAmount > 0) {
        decayNotice = `Inactive too long — lost ${decayAmount} Vibe Energy`;
      }
    } else {
      // Warning phase
      const warningMs = DECAY_THRESHOLD_MS - inactiveMs;
      if (warningMs < INACTIVITY_WARNING_HOURS * 60 * 60 * 1000 && energy > 0) {
        const hoursLeft = Math.ceil(warningMs / (60 * 60 * 1000));
        decayNotice = `Energy will decay in ${hoursLeft}h if inactive`;
      }
    }
  }

  return {
    energy: decayedEnergy,
    maxEnergy: MAX_ENERGY,
    lastRecharge,
    isFull,
    remainingMs: isFull ? 0 : Math.ceil((MAX_ENERGY - decayedEnergy) / RECHARGE_RATE_PER_MS),
    fraction: decayedEnergy / MAX_ENERGY,
    decayNotice: decayNotice,
    decayThresholdMs: DECAY_THRESHOLD_MS,
    inactivityHoursRemaining: ENERGY_DECAY_ENABLED ? Math.max(0, Math.floor((DECAY_THRESHOLD_MS - (now - lastRecharge)) / (60 * 60 * 1000))) : null,
  };
}

/* ---- Core Operations ---- */

/**
 * Force a recharge: apply elapsed-time energy and persist the refreshed
 * lastRecharge timestamp so future reads start from full.  getEnergy
 * already computes time-based recharge on the fly, so we only need to
 * persist the current value with a new anchor timestamp.
 */
async function recharge(userId) {
  const state = await getEnergy(userId);
  const now = Date.now();
  await persistEnergy(userId, state.energy, now);
  return buildState(state.energy, now, now);
}

/**
 * Spend `amount` of Vibe Energy. Returns { success, energy } on success
 * or { error, energy, needed } when the user cannot afford the action.
 */
async function spendEnergy(userId, amount) {
  const state = await getEnergy(userId);
  if (state.energy < amount) {
    return { error: 'Insufficient Vibe Energy', energy: state.energy, needed: amount };
  }
  const newEnergy = state.energy - amount;
  const now = Date.now();
  await persistEnergy(userId, newEnergy, now);
  return { success: true, energy: newEnergy, spent: amount };
}

/**
 * Grant `amount` of Vibe Energy (e.g. daily login bonus, event reward).
 * Capped at MAX_ENERGY.
 */
async function grantEnergy(userId, amount) {
  const state = await getEnergy(userId);
  const newEnergy = Math.min(MAX_ENERGY, state.energy + amount);
  const now = Date.now();
  if (newEnergy !== state.energy) {
    await persistEnergy(userId, newEnergy, now);
  }
  return { success: true, energy: newEnergy, granted: amount };
}

/**
 * Reset a user's energy back to full (admin/debug tool).
 */
async function resetEnergy(userId) {
  const now = Date.now();
  await persistEnergy(userId, MAX_ENERGY, now);
  return { success: true, energy: MAX_ENERGY };
}

/**
 * Internal test helper: force a specific lastRecharge timestamp in the
 * in-memory cache so recharge tests can simulate elapsed time without
 * actually waiting.  Not intended for production use.
 */
function _setLastRechargeForTest(userId, timestamp) {
  const cached = energyCache.get(userId);
  if (cached) {
    cached.lastRecharge = timestamp;
  } else {
    energyCache.set(userId, { energy: MAX_ENERGY, lastRecharge: timestamp });
  }
}

/** Internal test helper: clear the in-memory cache. Not for production use. */
function _resetCacheForTest() {
  energyCache.clear();
}

/* ---- Route Handlers ---- */

/**
 * GET /api/energy
 * Returns the authenticated user's current Vibe Energy state.
 */
async function handleGetEnergy(req, res) {
  try {
    const state = await getEnergy(req.user.sub);
    res.json({ energy: state });
  } catch (err) {
    logger.error('get energy error', { userId: req.user?.sub, error: err.message });
    res.status(500).json({ error: 'Failed to load Vibe Energy' });
  }
}

/**
 * POST /api/energy/recharge
 * Explicitly triggers a recharge (useful for manual refresh from the client).
 */
async function handleRecharge(req, res) {
  try {
    const state = await recharge(req.user.sub);
    res.json({ energy: state });
  } catch (err) {
    logger.error('recharge error', { userId: req.user?.sub, error: err.message });
    res.status(500).json({ error: 'Failed to recharge Vibe Energy' });
  }
}

/**
 * GET /api/energy/streak
 * Returns the user's current streak data and any applicable bonuses.
 */
async function handleStreak(req, res) {
  try {
    const streakData = await updateStreak(req.user.sub);
    const state = await getEnergy(req.user.sub);
    
    let milestoneMessage = null;
    if (streakData.newEnergy !== undefined && streakData.streakBonus > 0) {
      milestoneMessage = getStreakMilestoneMessage(streakData.consecutiveDays);
    }
    
    res.json({
      streak: {
        consecutiveDays: streakData.consecutiveDays,
        streakBonus: streakData.streakBonus,
        milestoneMessage: milestoneMessage,
        threshold: STREAK_BONUS_THRESHOLD,
        bonusAmount: STREAK_BONUS_ENERGY
      },
      energy: state
    });
  } catch (err) {
    logger.error('streak error', { userId: req.user?.sub, error: err.message });
    res.status(500).json({ error: 'Failed to load streak data' });
  }
}

/**
 * POST /api/energy/drop-song
 * Gate the song-drop feature behind Vibe Energy: spends DROP_SONG_COST
 * then delegates to songDrops.createDrop for the actual drop creation.
 */
async function handleDropSong(req, res) {
  try {
    const result = await spendEnergy(req.user.sub, DROP_SONG_COST);
    if (result.error) {
      return res.status(402).json({
        error: result.error,
        energy: result.energy,
        cost: DROP_SONG_COST,
      });
    }

    // Delegate to the existing song-drop creator — it populates res.json itself.
    await songDrops.createDrop(req, res);
  } catch (err) {
    logger.error('drop song energy error', { userId: req.user?.sub, error: err.message });
    res.status(500).json({ error: 'Failed to process drop song' });
  }
}

module.exports = {
  MAX_ENERGY,
  DROP_SONG_COST,
  FULL_RECHARGE_MS,
  RECHARGE_RATE_PER_MS,
  ENERGY_DECAY_ENABLED,
  DECAY_THRESHOLD_MS,
  DECAY_RATE_PER_HOUR,
  STREAK_BONUS_THRESHOLD,
  STREAK_BONUS_ENERGY,
  INACTIVITY_WARNING_HOURS,
  computeRecharged,
  buildState,
  getEnergy,
  recharge,
  spendEnergy,
  grantEnergy,
  resetEnergy,
  getStreakData,
  updateStreak,
  getStreakMilestoneMessage,
  handleGetEnergy,
  handleRecharge,
  handleStreak,
  handleDropSong,
  _setLastRechargeForTest,
  _resetCacheForTest,
};
