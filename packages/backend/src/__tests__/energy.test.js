'use strict';

/**
 * Unit tests for the Vibe Energy economy module.
 *
 * We install a no-op fake for src/db.js *before* requiring energy.js so
 * that dbQuery() resolves immediately instead of attempting a real
 * PostgreSQL connection (which would time out in CI).
 */

// --- Install fake db in require.cache BEFORE requiring energy.js ---
const DB_PATH = require.resolve('../db');
const fakeDb = {
  pool: {},
  query: async () => ({ rows: [], rowCount: 0 }), // SELECT returns no rows → cache fallback
  initDb: async () => {},
};
require.cache[DB_PATH] = {
  id: DB_PATH,
  filename: DB_PATH,
  loaded: true,
  exports: fakeDb,
};

const energy = require('../energy');
const { MAX_ENERGY, DROP_SONG_COST, FULL_RECHARGE_MS } = energy;

describe('Vibe Energy Economy', () => {
  beforeEach(() => {
    // Wipe all users from the in-memory cache so each test starts fresh
    energy._resetCacheForTest();
  });

  describe('getEnergy', () => {
    it('returns full energy for a new user', async () => {
      const state = await energy.getEnergy('brand-new-user');
      expect(state.energy).toBe(MAX_ENERGY);
      expect(state.maxEnergy).toBe(MAX_ENERGY);
      expect(state.fraction).toBe(1);
      expect(state.isFull).toBe(true);
      expect(state.remainingMs).toBe(0);
    });
  });

  describe('spendEnergy', () => {
    it('deducts energy when the user can afford it', async () => {
      const result = await energy.spendEnergy('test-user-1', 10);
      expect(result.success).toBe(true);
      expect(result.energy).toBe(MAX_ENERGY - 10);
      expect(result.spent).toBe(10);
    });

    it('rejects when energy is insufficient', async () => {
      await energy.spendEnergy('test-user-1', MAX_ENERGY - 5); // now has 5
      const result = await energy.spendEnergy('test-user-1', 10);
      expect(result.error).toMatch(/Insufficient/i);
      expect(result.energy).toBe(5);
      expect(result.needed).toBe(10);
    });

    it('handles spending exactly the full amount', async () => {
      const result = await energy.spendEnergy('test-user-1', MAX_ENERGY);
      expect(result.success).toBe(true);
      expect(result.energy).toBe(0);
    });
  });

  describe('grantEnergy', () => {
    it('adds energy up to the max cap', async () => {
      await energy.spendEnergy('test-user-1', MAX_ENERGY - 20); // now has 20
      const result = await energy.grantEnergy('test-user-1', 50);
      expect(result.energy).toBe(70);
      expect(result.granted).toBe(50);
    });

    it('caps at MAX_ENERGY even when granting more', async () => {
      const result = await energy.grantEnergy('test-user-1', 500);
      expect(result.energy).toBe(MAX_ENERGY);
    });
  });

  describe('recharge', () => {
    it('recharges to full from zero when enough time has passed', async () => {
      await energy.spendEnergy('test-user-1', MAX_ENERGY); // deplete to 0
      // Fast-forward lastRecharge far enough into the past for a full recharge
      energy._setLastRechargeForTest('test-user-1', Date.now() - FULL_RECHARGE_MS - 1000);
      const state = await energy.recharge('test-user-1');
      expect(state.energy).toBe(MAX_ENERGY);
      expect(state.isFull).toBe(true);
    });

    it('partially recharges based on elapsed time', async () => {
      await energy.spendEnergy('test-user-1', MAX_ENERGY - 50); // now has 50
      // 15 min = 1/4 of full recharge → gains 25 energy → 50 + 25 = 75
      const quarterRechargeMs = FULL_RECHARGE_MS / 4;
      energy._setLastRechargeForTest('test-user-1', Date.now() - quarterRechargeMs);
      const state = await energy.recharge('test-user-1');
      expect(state.energy).toBe(75);
    });
  });

  describe('resetEnergy', () => {
    it('resets energy back to full', async () => {
      await energy.spendEnergy('test-user-1', MAX_ENERGY - 5); // now has 5
      const result = await energy.resetEnergy('test-user-1');
      expect(result.energy).toBe(MAX_ENERGY);
    });
  });

  describe('computeRecharged', () => {
    it('returns full energy if already at max', () => {
      const result = energy.computeRecharged(MAX_ENERGY, Date.now(), Date.now());
      expect(result).toBe(MAX_ENERGY);
    });

    it('returns original energy if no time has elapsed', () => {
      const now = Date.now();
      const result = energy.computeRecharged(50, now, now);
      expect(result).toBe(50);
    });

    it('caps at MAX_ENERGY', () => {
      const now = Date.now();
      const result = energy.computeRecharged(80, now - FULL_RECHARGE_MS * 10, now);
      expect(result).toBe(MAX_ENERGY);
    });
  });

  describe('constants', () => {
    it('exports correct economy values', () => {
      expect(MAX_ENERGY).toBe(100);
      expect(DROP_SONG_COST).toBe(10);
      expect(FULL_RECHARGE_MS).toBe(60 * 60 * 1000);
    });
  });

  describe('handleDropSong route', () => {
    it('returns 402 when energy is insufficient', async () => {
      await energy.spendEnergy('test-user-1', MAX_ENERGY); // deplete
      const req = { user: { sub: 'test-user-1' }, body: { videoId: 'abc', title: 'Test' } };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
      await energy.handleDropSong(req, res);
      expect(res.status).toHaveBeenCalledWith(402);
      const data = res.json.mock.calls[0][0];
      expect(data.error).toMatch(/Insufficient/i);
      expect(data.cost).toBe(DROP_SONG_COST);
    });

    it('spends energy and delegates to songDrops on success', async () => {
      const req = { user: { sub: 'test-user-1', username: 'Tester' }, body: { videoId: 'abc123', title: 'Test Song' } };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
      await energy.handleDropSong(req, res);
      expect(res.status).toHaveBeenCalledWith(201);
      const data = res.json.mock.calls[0][0];
      expect(data.drop.videoId).toBe('abc123');
      expect(data.drop.fromUser).toBe('Tester');
    });

    it('requires a videoId', async () => {
      const req = { user: { sub: 'test-user-1', username: 'Tester' }, body: {} };
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
      await energy.handleDropSong(req, res);
      // Energy is spent, but songDrops returns 400 for missing videoId
      expect(res.status).toHaveBeenCalledWith(400);
    });
  });
});
