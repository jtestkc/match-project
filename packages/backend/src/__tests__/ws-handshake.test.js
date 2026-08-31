'use strict';

const http = require('http');
const WebSocket = require('ws');
const auth = require('../auth');

// wsServer/handlers/sessionStore all require('./redis'). vi.mock cannot
// intercept CommonJS require, so stub the module via require.cache (ENG-3
// harness pattern) to keep tests Redis-free.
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

function connect(port, token) {
  const query = token ? `?token=${encodeURIComponent(token)}` : '';
  const url = `ws://127.0.0.1:${port}/ws${query}`;
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const timer = setTimeout(() => {
      ws.terminate();
      reject(new Error('timed out waiting for ws connection'));
    }, 3000);
    ws.on('open', () => {
      clearTimeout(timer);
      resolve(ws);
    });
    ws.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    ws.on('close', () => {
      clearTimeout(timer);
      reject(new Error('ws closed before opening'));
    });
  });
}

describe('ws handshake auth', () => {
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
    wss.close();
    await new Promise((resolve) => server.close(resolve));
  });

  it('rejects a connection with no token', async () => {
    await expect(connect(port, null)).rejects.toThrow(/401/);
  });

  it('rejects a connection with an invalid token', async () => {
    await expect(connect(port, 'not-a-valid-jwt')).rejects.toThrow(/401/);
  });

  it('accepts a connection with a valid token', async () => {
    const token = auth.generateToken({ sub: 'u-1', username: 'tester', role: 'user' });
    const ws = await connect(port, token);
    expect(ws.readyState).toBe(WebSocket.OPEN);
    ws.close();
  });
});
