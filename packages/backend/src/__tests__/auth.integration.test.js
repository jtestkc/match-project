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

function request(app, method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, () => {
      const port = server.address().port;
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
          server.close();
          try {
            resolve({ status: res.statusCode, body: JSON.parse(data) });
          } catch {
            resolve({ status: res.statusCode, body: data });
          }
        });
      });
      req.on('error', (err) => {
        server.close();
        reject(err);
      });
      if (body) req.write(JSON.stringify(body));
      req.end();
    });
  });
}

describe('Auth API', () => {
  let app;

  beforeAll(() => {
    app = createApp();
  });

  beforeEach(() => {
    fakeDb.__reset();
  });

  it('registers a new user', async () => {
    const res = await request(app, 'POST', '/api/auth/register', { username: 'testuser', password: 'password123' });
    expect(res.status).toBe(201);
    expect(res.body.user).toBeTruthy();
    expect(res.body.user.username).toBe('testuser');
    expect(res.body.token).toBeTruthy();
  });

  it('rejects duplicate username', async () => {
    await request(app, 'POST', '/api/auth/register', { username: 'dupuser', password: 'password123' });
    const res = await request(app, 'POST', '/api/auth/register', { username: 'dupuser', password: 'password456' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/taken/i);
  });

  it('rejects missing fields', async () => {
    const res = await request(app, 'POST', '/api/auth/register', { username: 'nopass' });
    expect(res.status).toBe(400);
  });

  it('logs in with valid credentials', async () => {
    await request(app, 'POST', '/api/auth/register', { username: 'loginuser', password: 'password123' });
    const res = await request(app, 'POST', '/api/auth/login', { username: 'loginuser', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
  });

  it('rejects invalid password', async () => {
    const res = await request(app, 'POST', '/api/auth/login', { username: 'loginuser', password: 'wrongpass' });
    expect(res.status).toBe(401);
  });

  it('returns me with valid token', async () => {
    const reg = await request(app, 'POST', '/api/auth/register', { username: 'meuser', password: 'password123' });
    const res = await request(app, 'GET', '/api/auth/me', null, reg.body.token);
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBeTruthy();
    expect(res.body.user.username).toBe('meuser');
  });

  it('rejects me without token', async () => {
    const res = await request(app, 'GET', '/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('refreshes token', async () => {
    const reg = await request(app, 'POST', '/api/auth/register', { username: 'refreshuser', password: 'password123' });
    const res = await request(app, 'POST', '/api/auth/refresh', null, reg.body.token);
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
  });
});
