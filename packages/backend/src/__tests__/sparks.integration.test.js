const http = require('http');
const express = require('express');
const { installFakeDb, fakeDb } = require('./helpers/harness');
installFakeDb();
const { registerRoutes } = require('../routes');

function createApp() {
  const app = express();
  app.use(express.json());
  registerRoutes(app);
  return app;
}

let server, port;

function request(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port,
      path,
      method,
      headers: { 'Content-Type': 'application/json' },
    };
    if (token) options.headers['Authorization'] = `Bearer ${token}`;
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function registerUser(username) {
  const res = await request('POST', '/api/auth/register', { username, password: 'password123' });
  return res.body;
}

describe('Sparks API', () => {
  let app;
  let tokenA, tokenB, userA, userB;

  beforeAll(async () => {
    fakeDb.__reset();
    app = express();
    app.use(express.json());
    registerRoutes(app);
    await new Promise((resolve, reject) => {
      server = app.listen(0, () => {
        port = server.address().port;
        resolve();
      });
      server.on('error', reject);
    });
    // Register two users
    const a = await registerUser('sparkuser_a');
    userA = a.user;
    tokenA = a.token;
    const b = await registerUser('sparkuser_b');
    userB = b.user;
    tokenB = b.token;
  });

  afterAll(() => {
    server?.close();
  });

  it('rejects unauthenticated access', async () => {
    const res = await request('GET', '/api/sparks/quiz');
    expect(res.status).toBe(401);
  });

  it('gets quiz axes', async () => {
    const res = await request('GET', '/api/sparks/quiz', null, tokenA);
    expect(res.status).toBe(200);
    expect(res.body.axes).toBeTruthy();
    expect(Array.isArray(res.body.axes)).toBe(true);
  });

  it('saves quiz profile', async () => {
    const scores = { lyrical_melodic: 0.5, curator_shuffle: -0.3, nostalgic_futuristic: 0.8, hifi_lofi: 0.2, energy_ambient: -0.6 };
    const res = await request('PUT', '/api/sparks/quiz', { scores }, tokenA);
    expect(res.status).toBe(200);
    expect(res.body.profile).toBeTruthy();
  });

  it('gets matches after profile saved', async () => {
    const scores = { lyrical_melodic: 0.5, curator_shuffle: -0.3, nostalgic_futuristic: 0.8, hifi_lofi: 0.2, energy_ambient: -0.6 };
    await request('PUT', '/api/sparks/quiz', { scores }, tokenB);
    const res = await request('GET', '/api/sparks/matches', null, tokenA);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.matches)).toBe(true);
  });

  it('finds match between users', async () => {
    const res = await request('POST', '/api/sparks/find-match', { targetUserId: userB.id }, tokenA);
    expect(res.status).toBe(200);
    expect(res.body.targetUserId).toBe(userB.id);
    expect(typeof res.body.similarity).toBe('number');
  });
});
