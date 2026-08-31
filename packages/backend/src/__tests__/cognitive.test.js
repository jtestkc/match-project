const cognitive = require('../cognitive');

describe('Cognitive Quiz', () => {
  it('exports all 5 axes', () => {
    expect(cognitive.AXES).toEqual([
      'lyrical_melodic', 'curator_shuffle', 'nostalgic_futuristic', 'hifi_lofi', 'energy_ambient',
    ]);
  });

  it('stores and retrieves a profile', () => {
    const req = { user: { sub: 'user-1', username: 'testuser' }, body: { scores: { lyrical_melodic: 0.5, curator_shuffle: -0.3, nostalgic_futuristic: 0.8, hifi_lofi: -0.1, energy_ambient: 0.9 } } };
    const res = { json: vi.fn() };
    cognitive.upsertProfile(req, res);
    expect(res.json).toHaveBeenCalled();
    const data = res.json.mock.calls[0][0];
    expect(data.profile.userId).toBe('user-1');
    expect(data.profile.scores.lyrical_melodic).toBe(0.5);

    const profile = cognitive.getProfileByUserId('user-1');
    expect(profile.username).toBe('testuser');
  });

  it('rejects invalid scores', () => {
    const req = { user: { sub: 'user-2' }, body: { scores: { lyrical_melodic: 999 } } };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    cognitive.upsertProfile(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('clamps scores to -1..1 range', () => {
    const req = { user: { sub: 'user-3', username: 'clamp' }, body: { scores: { lyrical_melodic: 5, curator_shuffle: -10, nostalgic_futuristic: 0.55, hifi_lofi: -0.55, energy_ambient: 0 } } };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    cognitive.upsertProfile(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('returns normalized profile when valid', () => {
    const req = { user: { sub: 'user-4', username: 'norm' }, body: { scores: { lyrical_melodic: 0.55, curator_shuffle: -0.54, nostalgic_futuristic: 0.1, hifi_lofi: 1, energy_ambient: -1 } } };
    const res = { json: vi.fn() };
    cognitive.upsertProfile(req, res);
    const data = res.json.mock.calls[0][0];
    expect(data.profile.scores.lyrical_melodic).toBe(0.6);
    expect(data.profile.scores.curator_shuffle).toBe(-0.5);
  });

  it('returns null for missing profile', () => {
    expect(cognitive.getProfileByUserId('nonexistent')).toBeNull();
  });
});
