const store = require('../sessionStore');

describe('sessionStore', () => {
  beforeEach(() => {
    store.activeSessions.clear();
  });

  it('creates and retrieves a session', () => {
    const session = store.createSession({ hostClientId: 'host-1', username: 'Host', pin: null, maxUsers: 10 });
    expect(session.id).toBeTruthy();
    expect(session.host).toBe('host-1');
    expect(session.maxUsers).toBe(10);
    expect(session.clients.size).toBe(1);

    const retrieved = store.getSession(session.id);
    expect(retrieved).toBe(session);
  });

  it('clamps maxUsers within bounds', () => {
    const s1 = store.createSession({ hostClientId: 'h1', username: 'H', pin: null, maxUsers: 1 });
    expect(s1.maxUsers).toBe(2);
    const s2 = store.createSession({ hostClientId: 'h2', username: 'H', pin: null, maxUsers: 100 });
    expect(s2.maxUsers).toBe(20);
  });

  it('builds user list', () => {
    const session = store.createSession({ hostClientId: 'h1', username: 'Alice', pin: null, maxUsers: 10 });
    store.addClient(session, 'g1', null, 'Bob', false);
    const users = store.buildUserList(session);
    expect(users).toHaveLength(2);
    expect(users.find(u => u.clientId === 'h1').isHost).toBe(true);
    expect(users.find(u => u.clientId === 'g1').username).toBe('Bob');
  });

  it('adds and removes clients', () => {
    const session = store.createSession({ hostClientId: 'h1', username: 'Host', pin: null, maxUsers: 10 });
    store.addClient(session, 'g1', null, 'Guest1', false);
    expect(session.clients.size).toBe(2);
    store.removeClient(session, 'g1');
    expect(session.clients.size).toBe(1);
    expect(store.isEmpty(session)).toBe(false);
    store.removeClient(session, 'h1');
    expect(store.isEmpty(session)).toBe(true);
  });

  it('reports public session list without exposing pins', () => {
    store.createSession({ hostClientId: 'h1', username: 'Host', pin: '1234', maxUsers: 5 });
    store.createSession({ hostClientId: 'h2', username: 'Host2', pin: null, maxUsers: 10 });
    const list = store.getPublicSessionList();
    expect(list).toHaveLength(2);
    expect(list[0].hasPin).toBe(true);
    expect(list[0].pin).toBeUndefined();
    expect(list[1].hasPin).toBe(false);
  });

  it('returns session metadata', () => {
    const session = store.createSession({ hostClientId: 'h1', username: 'Host', pin: null, maxUsers: 10 });
    const meta = store.getSessionMeta(session.id);
    expect(meta.id).toBe(session.id);
    expect(meta.userCount).toBe(1);
    expect(meta.host).toBe('h1');
    expect(meta.pin).toBeUndefined();

    expect(store.getSessionMeta('nonexistent')).toBeNull();
  });

  it('kicks a client from the session', () => {
    const session = store.createSession({ hostClientId: 'h1', username: 'Host', pin: null, maxUsers: 10 });
    store.addClient(session, 'g1', null, 'Guest1', false);
    const kicked = store.kickClient(session.id, 'g1');
    expect(kicked.username).toBe('Guest1');
    expect(session.clients.has('g1')).toBe(false);
    expect(store.kickClient(session.id, 'nonexistent')).toBeNull();
    expect(store.kickClient('nonexistent', 'g1')).toBeNull();
  });

  it('manages mute state', () => {
    const session = store.createSession({ hostClientId: 'h1', username: 'Host', pin: null, maxUsers: 10 });
    expect(store.isMuted(session.id, 'g1')).toBe(false);
    store.setMuted(session.id, 'g1', true);
    expect(store.isMuted(session.id, 'g1')).toBe(true);
    store.setMuted(session.id, 'g1', false);
    expect(store.isMuted(session.id, 'g1')).toBe(false);
  });

  it('generates unique session IDs', () => {
    const ids = new Set();
    for (let i = 0; i < 100; i++) {
      ids.add(store.generateSessionId());
    }
    expect(ids.size).toBe(100);
  });
});
