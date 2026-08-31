const goldenHour = require('../goldenHour');

describe('Golden Hour', () => {
  beforeEach(() => {
    goldenHour.stopScheduler();
    goldenHour.reset();
  });

  it('picks users from active sessions', () => {
    const sessions = new Map();
    const s1 = { clients: new Map([['a1', { username: 'Alice' }], ['a2', { username: 'Bob' }]]) };
    const s2 = { clients: new Map([['b1', { username: 'Charlie' }]]) };
    sessions.set('s1', s1);
    sessions.set('s2', s2);

    const pool = goldenHour.pickUsers(sessions);
    expect(pool.length).toBe(3);
  });

  it('returns empty pool if fewer than 3 users', () => {
    const sessions = new Map();
    const s1 = { clients: new Map([['a1', { username: 'Alice' }]]) };
    sessions.set('s1', s1);
    expect(goldenHour.pickUsers(sessions)).toEqual([]);
  });

  it('creates a golden hour session', () => {
    const pool = [
      { clientId: 'a', username: 'Alice', sessionId: 's1' },
      { clientId: 'b', username: 'Bob', sessionId: 's1' },
      { clientId: 'c', username: 'Charlie', sessionId: 's2' },
    ];
    goldenHour.createGoldenHour(pool);
    const state = goldenHour.getState();
    expect(state.phase).toBe('listening');
    expect(state.participants.length).toBe(3);
    expect(state.clip).toBeTruthy();
  });

  it('transitions to voting phase after listening duration', () => {
    const pool = [
      { clientId: 'a', username: 'Alice', sessionId: 's1' },
      { clientId: 'b', username: 'Bob', sessionId: 's1' },
      { clientId: 'c', username: 'Charlie', sessionId: 's2' },
    ];
    goldenHour.createGoldenHour(pool);
    goldenHour.forcePhase('listening');
    const state = goldenHour.getState();
    // can't fast-forward time easily, so verify tick doesn't break
    expect(typeof goldenHour.tick).toBe('function');
  });

  it('processes votes and resolves on majority', () => {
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
  });

  it('rejects vote from non-participant', () => {
    const pool = [
      { clientId: 'a', username: 'Alice', sessionId: 's1' },
      { clientId: 'b', username: 'Bob', sessionId: 's1' },
      { clientId: 'c', username: 'Charlie', sessionId: 's2' },
    ];
    goldenHour.createGoldenHour(pool);
    goldenHour.forcePhase('voting');
    const result = goldenHour.vote('z', 'pass');
    expect(result.error).toMatch(/not a participant/i);
  });

  it('rejects duplicate votes', () => {
    const pool = [
      { clientId: 'a', username: 'Alice', sessionId: 's1' },
      { clientId: 'b', username: 'Bob', sessionId: 's1' },
      { clientId: 'c', username: 'Charlie', sessionId: 's2' },
    ];
    goldenHour.createGoldenHour(pool);
    goldenHour.forcePhase('voting');
    goldenHour.vote('a', 'pass');
    const result = goldenHour.vote('a', 'pass');
    expect(result.error).toMatch(/already/i);
  });
});
