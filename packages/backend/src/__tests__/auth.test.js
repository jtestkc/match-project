const { generateToken, verifyToken } = require('../auth');

describe('auth token', () => {
  it('generates and verifies a valid token', () => {
    const payload = { sub: 'user-123', username: 'testuser' };
    const token = generateToken(payload);
    expect(token).toBeTruthy();
    expect(typeof token).toBe('string');

    const result = verifyToken(token);
    expect(result.valid).toBe(true);
    expect(result.payload.sub).toBe('user-123');
    expect(result.payload.username).toBe('testuser');
  });

  it('rejects an invalid token', () => {
    const result = verifyToken('not-a-real-token');
    expect(result.valid).toBe(false);
    expect(result.error).toBeTruthy();
  });

  it('rejects a tampered token', () => {
    const payload = { sub: 'user-123', username: 'testuser' };
    const token = generateToken(payload);
    const parts = token.split('.');
    const tampered = parts[0] + '.' + parts[1] + '.invalidsig';
    const result = verifyToken(tampered);
    expect(result.valid).toBe(false);
  });
});
