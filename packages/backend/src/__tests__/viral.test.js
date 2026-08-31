const invite = require('../invite');
const shareCards = require('../shareCards');
const leaderboard = require('../leaderboard');
const store = require('../sessionStore');
const goldenHour = require('../goldenHour');
const sparkEngine = require('../sparkEngine');

describe('Invite System', () => {
  beforeEach(() => {
    // clear all invites by creating new sessions
    for (const [id] of store.activeSessions) store.destroy(id);
  });

  it('creates an invite code for a valid session', () => {
    const session = store.createSession({ hostClientId: 'host1', username: 'Alice', pin: null, maxUsers: 5 });
    const inv = invite.createInvite(session.id, 'host1');
    expect(inv).toBeTruthy();
    expect(inv.code).toBeTruthy();
    expect(inv.code.length).toBe(8);
    expect(inv.sessionId).toBe(session.id);
  });

  it('returns null for invalid session', () => {
    const inv = invite.createInvite('NONEXIST', 'host1');
    expect(inv).toBeNull();
  });

  it('resolves a valid invite code', () => {
    const session = store.createSession({ hostClientId: 'host1', username: 'Alice', pin: null, maxUsers: 5 });
    const inv = invite.createInvite(session.id, 'host1');
    const result = invite.resolveInvite(inv.code);
    expect(result).toBeTruthy();
    expect(result.invite.code).toBe(inv.code);
    expect(result.space).toBeTruthy();
    expect(result.space.id).toBe(session.id);
  });

  it('returns null for expired or invalid invite', () => {
    const result = invite.resolveInvite('INVALID');
    expect(result).toBeNull();
  });
});

describe('Share Cards', () => {
  beforeEach(() => {
    for (const [id] of store.activeSessions) store.destroy(id);
  });

  it('returns a share card for a valid space', () => {
    const session = store.createSession({ hostClientId: 'host1', username: 'Alice', pin: null, maxUsers: 5 });
    const card = shareCards.getShareCard('space', session.id);
    expect(card).toBeTruthy();
    expect(card.type).toBe('space');
  });

  it('returns null for missing space', () => {
    const card = shareCards.getShareCard('space', 'FAKE');
    expect(card).toBeNull();
  });

  it('returns null for unknown type', () => {
    const card = shareCards.getShareCard('invalid', 'x');
    expect(card).toBeNull();
  });
});

describe('Leaderboard', () => {
  beforeEach(() => {
    // leaderboard uses an in-memory array — reset by clearing events
    leaderboard.getLeaderboard(); // warm up
  });

  it('tracks and returns leaderboard entries', () => {
    leaderboard.trackEvent(leaderboard.EVENT_TYPES.TRACK_PLAY, { videoId: 'v1', videoTitle: 'Song A' });
    leaderboard.trackEvent(leaderboard.EVENT_TYPES.TRACK_PLAY, { videoId: 'v1', videoTitle: 'Song A' });
    leaderboard.trackEvent(leaderboard.EVENT_TYPES.TRACK_PLAY, { videoId: 'v2', videoTitle: 'Song B' });
    const lb = leaderboard.getLeaderboard({ type: leaderboard.EVENT_TYPES.TRACK_PLAY });
    expect(lb.length).toBe(2);
    expect(lb[0].count).toBe(2);
    expect(lb[1].count).toBe(1);
  });

  it('tracks golden hour events', () => {
    leaderboard.trackEvent(leaderboard.EVENT_TYPES.GOLDEN_HOUR_PASS, { sessionId: 'gh1', passRatio: 0.8 });
    const lb = leaderboard.getLeaderboard({ type: leaderboard.EVENT_TYPES.GOLDEN_HOUR_PASS });
    expect(lb.length).toBe(1);
    expect(lb[0].count).toBe(1);
  });

  it('tracks spark matches', () => {
    leaderboard.trackEvent(leaderboard.EVENT_TYPES.SPARK_MATCH, { sparkId: 's1', userA: 'a', userB: 'b' });
    const lb = leaderboard.getLeaderboard({ type: leaderboard.EVENT_TYPES.SPARK_MATCH });
    expect(lb.length).toBe(1);
  });

  it('supports period filtering', () => {
    // events use current timestamp so they fall in 'day' range
    leaderboard.trackEvent(leaderboard.EVENT_TYPES.TRACK_PLAY, { videoId: 'v1', videoTitle: 'Song' });
    const lb = leaderboard.getLeaderboard({ period: 'day' });
    expect(lb.length).toBeGreaterThanOrEqual(1);
  });
});

describe('Golden Hour leaderboard integration', () => {
  beforeEach(() => {
    goldenHour.stopScheduler();
    goldenHour.reset();
  });

  it('tracks golden hour pass event on resolution', () => {
    const pool = [
      { clientId: 'a', username: 'Alice', sessionId: 's1' },
      { clientId: 'b', username: 'Bob', sessionId: 's1' },
      { clientId: 'c', username: 'Charlie', sessionId: 's2' },
    ];
    goldenHour.createGoldenHour(pool);
    goldenHour.forcePhase('voting');
    goldenHour.vote('a', 'pass');
    goldenHour.vote('b', 'pass');
    goldenHour.vote('c', 'pass');
    const state = goldenHour.getState();
    expect(state.passed).toBe(true);
    const lb = leaderboard.getLeaderboard({ type: leaderboard.EVENT_TYPES.GOLDEN_HOUR_PASS });
    expect(lb.length).toBeGreaterThanOrEqual(1);
  });
});

describe('Spark Engine leaderboard integration', () => {
  it('tracks spark match event on mutual extend', () => {
    const spark = sparkEngine.createSpark('u1', 'Alice', 'u2', 'Bob');
    sparkEngine.advancePhase(spark.id); // advance to reveal
    spark.phaseStartedAt = Date.now() - 4000; // ensure extension window
    spark.phase = 'extension';
    sparkEngine.submitDecision(spark.id, 'u1', 'extend');
    sparkEngine.submitDecision(spark.id, 'u2', 'extend');
    const lb = leaderboard.getLeaderboard({ type: leaderboard.EVENT_TYPES.SPARK_MATCH });
    expect(lb.length).toBeGreaterThanOrEqual(1);
  });
});
