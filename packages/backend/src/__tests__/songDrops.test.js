const songDrops = require('../songDrops');

describe('Song Drops', () => {
  it('creates a drop', async () => {
    const req = { body: { videoId: 'abc123', title: 'Test Song', message: 'Check this out' }, user: { sub: 'u1', username: 'Tester' } };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await songDrops.createDrop(req, res);
    expect(res.status).toHaveBeenCalledWith(201);
    const data = res.json.mock.calls[0][0];
    expect(data.drop.token).toBeTruthy();
    expect(data.drop.videoId).toBe('abc123');
  });

  it('requires videoId', async () => {
    const req = { body: {}, user: null };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await songDrops.createDrop(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('claims a drop by token', async () => {
    const req = { body: { videoId: 'xyz789', title: 'Drop' }, user: { sub: 'u1', username: 'Alice' } };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await songDrops.createDrop(req, res);
    const token = res.json.mock.calls[0][0].drop.token;

    const claimReq = { params: { token }, user: { sub: 'u2' } };
    const claimRes = { json: vi.fn() };
    await songDrops.claimDrop(claimReq, claimRes);
    const data = claimRes.json.mock.calls[0][0];
    expect(data.videoId).toBe('xyz789');
  });

  it('rejects already-claimed drops', async () => {
    const req = { body: { videoId: 'dup' }, user: { sub: 'u1' } };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await songDrops.createDrop(req, res);
    const token = res.json.mock.calls[0][0].drop.token;

    const claimReq = { params: { token }, user: { sub: 'u2' } };
    const claimRes = { json: vi.fn(), status: vi.fn().mockReturnThis() };
    await songDrops.claimDrop(claimReq, claimRes);
    await songDrops.claimDrop(claimReq, claimRes);
    expect(claimRes.status).toHaveBeenCalledWith(410);
  });

  it('rejects invalid token', async () => {
    const req = { params: { token: 'invalid' }, user: null };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await songDrops.claimDrop(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});
