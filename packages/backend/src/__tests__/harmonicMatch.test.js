const cognitive = require('../cognitive');
const harmonicMatch = require('../harmonicMatch');

const SCORES_A = { lyrical_melodic: 0.8, curator_shuffle: -0.5, nostalgic_futuristic: 0.2, hifi_lofi: 0.9, energy_ambient: -0.3 };
const SCORES_B = { lyrical_melodic: 0.7, curator_shuffle: -0.4, nostalgic_futuristic: 0.3, hifi_lofi: 0.8, energy_ambient: -0.2 };
const SCORES_C = { lyrical_melodic: -0.8, curator_shuffle: 0.9, nostalgic_futuristic: -0.7, hifi_lofi: -0.9, energy_ambient: 0.8 };

describe('Harmonic Matching', () => {
  beforeAll(() => {
    const reqA = { user: { sub: 'user-a', username: 'Alice' }, body: { scores: SCORES_A } };
    const reqB = { user: { sub: 'user-b', username: 'Bob' }, body: { scores: SCORES_B } };
    const reqC = { user: { sub: 'user-c', username: 'Charlie' }, body: { scores: SCORES_C } };
    const res = { json: vi.fn() };
    cognitive.upsertProfile(reqA, res);
    cognitive.upsertProfile(reqB, res);
    cognitive.upsertProfile(reqC, res);
  });

  it('computes similarity between similar profiles', () => {
    const a = cognitive.getProfileByUserId('user-a');
    const b = cognitive.getProfileByUserId('user-b');
    const score = harmonicMatch.similarityScore(a, b);
    expect(score).toBeGreaterThan(0.8);
    expect(score).toBeLessThanOrEqual(1);
  });

  it('computes similarity between dissimilar profiles', () => {
    const a = cognitive.getProfileByUserId('user-a');
    const c = cognitive.getProfileByUserId('user-c');
    const score = harmonicMatch.similarityScore(a, c);
    expect(score).toBeLessThan(0.35);
  });

  it('finds matches for a user with similar profiles', () => {
    const matches = harmonicMatch.findMatches('user-a');
    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(matches[0].userId).toBe('user-b');
  });

  it('detects mutual matches', () => {
    const mutual = harmonicMatch.mutualMatch('user-a', 'user-b');
    expect(mutual).toBe(true);
  });

  it('does not match dissimilar users', () => {
    const matches = harmonicMatch.findMatches('user-c');
    expect(matches.length).toBe(0);
  });
});
