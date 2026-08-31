const http = require('http');
const express = require('express');
const dmca = require('../dmca');

function createTestApp() {
  const app = express();
  app.use(express.json());
  app.post('/dmca/takedown', dmca.handleTakedown);
  app.post('/dmca/counter-notice', dmca.handleCounterNotice);
  app.get('/dmca/notices', dmca.handleListNotices);
  return app;
}

function request(app, method, path, body) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, () => {
      const { port } = server.address();
      const opts = {
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers: { 'Content-Type': 'application/json' },
      };
      const req = http.request(opts, (res) => {
        let data = '';
        res.on('data', (chunk) => data += chunk);
        res.on('end', () => {
          server.close();
          try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
          catch { resolve({ status: res.statusCode, body: data }); }
        });
      });
      req.on('error', (err) => { server.close(); reject(err); });
      if (body) req.write(JSON.stringify(body));
      req.end();
    });
  });
}

describe('DMCA takedown', () => {
  const app = createTestApp();

  it('rejects missing fields', async () => {
    const res = await request(app, 'POST', '/dmca/takedown', {});
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/missing/i);
  });

  it('accepts a valid takedown notice', async () => {
    const res = await request(app, 'POST', '/dmca/takedown', {
      contentId: 'video-123',
      contentTitle: 'Test Song',
      infringingUrl: 'https://beat-match.example/session/abc',
      copyrightOwner: 'Test Records',
      email: 'owner@test.com',
      signature: 'John Doe',
    });
    expect(res.status).toBe(201);
    expect(res.body.noticeId).toBeTruthy();
    expect(res.body.status).toBe('active');
  });

  it('rejects duplicate notices for same content', async () => {
    const res = await request(app, 'POST', '/dmca/takedown', {
      contentId: 'video-123',
      contentTitle: 'Test Song',
      infringingUrl: 'https://example.com/session/abc',
      copyrightOwner: 'Test Records',
      email: 'owner@test.com',
      signature: 'John Doe',
    });
    expect(res.status).toBe(409);
  });

  it('accepts a counter-notice', async () => {
    const res = await request(app, 'POST', '/dmca/counter-notice', {
      noticeId: (await request(app, 'POST', '/dmca/takedown', {
        contentId: 'video-456',
        contentTitle: 'My Track',
        infringingUrl: 'https://example.com/session/def',
        copyrightOwner: 'Claimant Corp',
        email: 'claimant@test.com',
        signature: 'Agent Smith',
      })).body.noticeId,
      contentId: 'video-456',
      fullName: 'Jane User',
      email: 'jane@test.com',
      signature: 'Jane User',
      statement: 'This content is my original work',
    });
    expect(res.status).toBe(201);
    expect(res.body.counterId).toBeTruthy();
    expect(res.body.status).toBe('pending');
  });
});
