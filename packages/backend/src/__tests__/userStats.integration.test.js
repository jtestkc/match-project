'use strict';

const { installFakeDb, fakeDb } = require('./helpers/harness');
installFakeDb();
const { registerRoutes } = require('../routes');

const http = require('http');
const express = require('express');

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
      req.on('error', (err) => { server.close(); reject(err); });
      if (body) req.write(JSON.stringify(body));
      req.end();
    });
  });
}

describe('User stats API', () => {
  let app;

  beforeAll(() => {
    app = createApp();
  });

  beforeEach(() => {
    fakeDb.__reset();
  });

  it('returns 401 without a token', async () => {
    const res = await request(app, 'GET', '/api/users/me/stats');
    expect(res.status).toBe(401);
  });

  it('returns the authenticated user stats', async () => {
    const reg = await request(app, 'POST', '/api/auth/register', {
      username: 'statsuser',
      password: 'password123',
    });
    expect(reg.body.token).toBeTruthy();

    const res = await request(app, 'GET', '/api/users/me/stats', null, reg.body.token);
    expect(res.status).toBe(200);
    expect(res.body.stats).toEqual({ sparks: 3, sessions: 2, streak: 3 });
  });
});
