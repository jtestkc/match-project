'use strict';

// Hermetic WS session E2E: create/join/rejoin/PIN + host sync broadcast.
// No Postgres, no Redis. Config env is set BEFORE any module require so the
// per-IP WS rate limit cannot trip during a multi-socket suite.
process.env.WS_RATE_LIMIT_MAX = '100';
process.env.WS_RATE_LIMIT_WINDOW_MS = '60000';

const http = require('http');
const WebSocket = require('ws');
const auth = require('../auth');

// vi.mock cannot intercept CommonJS require; stub redis via require.cache so
// wsServer/handlers/sessionStore never attempt a real connection.
const redisPath = require.resolve('../redis');
require.cache[redisPath] = {
  id: redisPath,
  filename: redisPath,
  loaded: true,
  exports: {
    subscribeToBroadcasts: () => {},
    publishBroadcast: () => {},
    getRedisClient: () => null,
    isConnected: () => false,
    getSession: async () => null,
    setSession: async () => {},
    deleteSession: async () => {},
    saveUserSession: async () => {},
    getUserSession: async () => null,
    deleteUserSession: async () => {},
  },
};

const { createWsServer } = require('../wsServer');
const store = require('../sessionStore');

function openClient(port, token) {
  const query = token ? `?token=${encodeURIComponent(token)}` : '';
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws${query}`);
    const client = { ws, messages: [], waiters: [] };
    const timer = setTimeout(() => {
      ws.terminate();
      reject(new Error('timed out opening ws'));
    }, 3000);
    ws.on('open', () => {
      clearTimeout(timer);
      resolve(client);
    });
    ws.on('message', (data) => {
      let msg;
      try {
        msg = JSON.parse(data.toString());
      } catch {
        return;
      }
      const idx = client.waiters.findIndex((w) => w.type === msg.type);
      if (idx >= 0) {
        const [w] = client.waiters.splice(idx, 1);
        clearTimeout(w.timer);
        w.resolve(msg);
      } else {
        client.messages.push(msg);
      }
    });
    ws.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function waitFor(client, type, timeoutMs = 3000) {
  const idx = client.messages.findIndex((m) => m.type === type);
  if (idx >= 0) return Promise.resolve(client.messages.splice(idx, 1)[0]);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out waiting for message type "${type}"`)), timeoutMs);
    client.waiters.push({ type, resolve, timer });
  });
}

function send(client, obj) {
  client.ws.send(JSON.stringify(obj));
}

function terminate(client) {
  try {
    client.ws.terminate();
  } catch {
    /* noop */
  }
}

function token(sub, username) {
  return auth.generateToken({ sub, username, role: 'user' });
}

describe('ws session e2e (create / join / rejoin / PIN / sync)', () => {
  let server;
  let wss;
  let port;

  beforeAll(async () => {
    server = http.createServer();
    wss = createWsServer(server);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    port = server.address().port;
  });

  afterAll(async () => {
    for (const c of wss.clients) c.terminate();
    await new Promise((resolve) => wss.close(resolve));
    await new Promise((resolve) => server.close(resolve));
  }, 15000);

  beforeEach(() => {
    store.activeSessions.clear();
  });

  afterEach(() => {
    for (const id of Array.from(store.activeSessions.keys())) store.destroy(id);
  });

  it('create echoes the PIN and host role', async () => {
    const host = await openClient(port, token('host-1', 'Host'));
    try {
      send(host, { type: 'create', username: 'Host', pin: '1234', clientId: 'host-1' });
      const created = await waitFor(host, 'created');
      expect(created.sessionId).toMatch(/^[A-Z0-9]{8}$/);
      expect(created.pin).toBe('1234');
      expect(created.role).toBe('host');
      expect(created.clientId).toBe('host-1');
    } finally {
      terminate(host);
    }
  });

  it('rejects join with the wrong PIN', async () => {
    const host = await openClient(port, token('host-1', 'Host'));
    const guest = await openClient(port, token('guest-1', 'Guest'));
    try {
      send(host, { type: 'create', username: 'Host', pin: '1234', clientId: 'host-1' });
      const created = await waitFor(host, 'created');
      send(guest, { type: 'join', sessionId: created.sessionId, username: 'Guest', pin: '9999', clientId: 'guest-1' });
      const err = await waitFor(guest, 'error');
      expect(err.message).toBe('Invalid PIN');
    } finally {
      terminate(host);
      terminate(guest);
    }
  });

  it('joins with the correct PIN and notifies the host', async () => {
    const host = await openClient(port, token('host-1', 'Host'));
    const guest = await openClient(port, token('guest-1', 'Guest'));
    try {
      send(host, { type: 'create', username: 'Host', pin: '1234', clientId: 'host-1' });
      const created = await waitFor(host, 'created');
      send(guest, { type: 'join', sessionId: created.sessionId, username: 'Guest', pin: '1234', clientId: 'guest-1' });
      const joined = await waitFor(guest, 'joined');
      expect(joined.role).toBe('guest');
      expect(joined.isHost).toBe(false);
      expect(joined.pin).toBe('1234');
      const notice = await waitFor(host, 'user_joined');
      expect(notice.username).toBe('Guest');
    } finally {
      terminate(host);
      terminate(guest);
    }
  });

  it('rejoins a PIN-protected session via the join message with a fresh socket (working PIN-rejoin path)', async () => {
    const host = await openClient(port, token('host-1', 'Host'));
    const guest1 = await openClient(port, token('guest-1', 'Guest'));
    try {
      send(host, { type: 'create', username: 'Host', pin: '1234', clientId: 'host-1' });
      const created = await waitFor(host, 'created');
      send(guest1, { type: 'join', sessionId: created.sessionId, username: 'Guest', pin: '1234', clientId: 'guest-1' });
      await waitFor(guest1, 'joined');
      terminate(guest1);

      const guest2 = await openClient(port, token('guest-1', 'Guest'));
      send(guest2, { type: 'join', sessionId: created.sessionId, username: 'Guest', pin: '1234', clientId: 'guest-1' });
      const rejoined = await waitFor(guest2, 'joined');
      expect(rejoined.role).toBe('guest');
      expect(rejoined.isHost).toBe(false);
    } finally {
      terminate(host);
    }
  });

  it('preserves host role when the host rejoins a non-PIN session', async () => {
    const host1 = await openClient(port, token('host-1', 'Host'));
    let host2 = null;
    try {
      send(host1, { type: 'create', username: 'Host', clientId: 'host-1' });
      const created = await waitFor(host1, 'created');
      terminate(host1);

      host2 = await openClient(port, token('host-1', 'Host'));
      send(host2, { type: 'join', sessionId: created.sessionId, username: 'Host', clientId: 'host-1' });
      const joined = await waitFor(host2, 'joined');
      expect(joined.role).toBe('host');
      expect(joined.isHost).toBe(true);
    } finally {
      terminate(host1);
      if (host2) terminate(host2);
    }
  });

  it('rejoins a non-PIN session via the rejoin message', async () => {
    const host = await openClient(port, token('host-1', 'Host'));
    const guest1 = await openClient(port, token('guest-1', 'Guest'));
    try {
      send(host, { type: 'create', username: 'Host', clientId: 'host-1' });
      const created = await waitFor(host, 'created');
      send(guest1, { type: 'join', sessionId: created.sessionId, username: 'Guest', clientId: 'guest-1' });
      await waitFor(guest1, 'joined');
      terminate(guest1);

      const guest2 = await openClient(port, token('guest-1', 'Guest'));
      send(guest2, { type: 'rejoin', sessionId: created.sessionId, username: 'Guest', clientId: 'guest-1' });
      const rejoined = await waitFor(guest2, 'joined');
      expect(rejoined.role).toBe('guest');
    } finally {
      terminate(host);
    }
  });

  it('rejects rejoin of a PIN-protected session with the wrong PIN', async () => {
    const host = await openClient(port, token('host-1', 'Host'));
    try {
      send(host, { type: 'create', username: 'Host', pin: '1234', clientId: 'host-1' });
      const created = await waitFor(host, 'created');
      const guest = await openClient(port, token('guest-1', 'Guest'));
      send(guest, { type: 'rejoin', sessionId: created.sessionId, username: 'Guest', pin: '9999', clientId: 'guest-1' });
      const err = await waitFor(guest, 'error');
      expect(err.message).toBe('Invalid PIN');
      terminate(guest);
    } finally {
      terminate(host);
    }
  });

  it('accepts rejoin of a PIN-protected session when the correct PIN is supplied', async () => {
    const host = await openClient(port, token('host-1', 'Host'));
    try {
      send(host, { type: 'create', username: 'Host', pin: '1234', clientId: 'host-1' });
      const created = await waitFor(host, 'created');
      const guest = await openClient(port, token('guest-1', 'Guest'));
      send(guest, { type: 'rejoin', sessionId: created.sessionId, username: 'Guest', pin: '1234', clientId: 'guest-1' });
      const joined = await waitFor(guest, 'joined');
      expect(joined.role).toBe('guest');
      terminate(guest);
    } finally {
      terminate(host);
    }
  });

  it('keeps the rejoined host bound to the live session after the leave-debounce window', async () => {
    const host1 = await openClient(port, token('host-1', 'Host'));
    let host2 = null;
    let sid = null;
    try {
      send(host1, { type: 'create', username: 'Host', clientId: 'host-1' });
      const created = await waitFor(host1, 'created');
      sid = created.sessionId;
      terminate(host1);

      host2 = await openClient(port, token('host-1', 'Host'));
      send(host2, { type: 'join', sessionId: sid, username: 'Host', clientId: 'host-1' });
      await waitFor(host2, 'joined');

      // leaveDebounceMs default is 3000; a rejoin on a fresh socket must cancel
      // the previous socket's pending leave timeout instead of removing the
      // rejoined client and destroying the session.
      await new Promise((r) => setTimeout(r, 3600));
      expect(store.getSession(sid)).not.toBeNull();
    } finally {
      terminate(host1);
      if (host2) terminate(host2);
    }
  });

  it('broadcasts host sync (play) to session guests', async () => {
    const host = await openClient(port, token('host-1', 'Host'));
    const guest = await openClient(port, token('guest-1', 'Guest'));
    try {
      send(host, { type: 'create', username: 'Host', pin: '1234', clientId: 'host-1' });
      const created = await waitFor(host, 'created');
      send(guest, { type: 'join', sessionId: created.sessionId, username: 'Guest', pin: '1234', clientId: 'guest-1' });
      await waitFor(guest, 'joined');

      send(host, { type: 'sync', command: 'play', videoId: 'vid-1', videoTitle: 'Song', position: 5, state: 'playing' });
      const sync = await waitFor(guest, 'sync');
      expect(sync.command).toBe('play');
      expect(sync.videoId).toBe('vid-1');
      expect(sync.state).toBe('playing');
      expect(sync.position).toBe(5);
    } finally {
      terminate(host);
      terminate(guest);
    }
  });

  it('rejects a join that omits the required username (mirrors current frontend host-rejoin payload)', async () => {
    const host = await openClient(port, token('host-1', 'Host'));
    const guest = await openClient(port, token('guest-1', 'Guest'));
    try {
      send(host, { type: 'create', username: 'Host', pin: '1234', clientId: 'host-1' });
      const created = await waitFor(host, 'created');
      send(guest, { type: 'join', sessionId: created.sessionId, clientId: 'guest-1' });
      const err = await waitFor(guest, 'error');
      expect(err.message).toBe('Invalid message format');
    } finally {
      terminate(host);
      terminate(guest);
    }
  });
});
