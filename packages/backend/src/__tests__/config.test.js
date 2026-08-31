const config = require('../config');

describe('config', () => {
  it('has server defaults', () => {
    expect(config.server).toBeDefined();
    expect(config.server.port).toBe(3001);
    expect(config.server.host).toBe('0.0.0.0');
    expect(['development', 'test']).toContain(config.server.environment);
  });

  it('has session limits', () => {
    expect(config.session.maxUsersPerSession).toBe(20);
    expect(config.session.maxUsersHardCap).toBe(20);
    expect(config.session.minUsers).toBe(2);
  });

  it('has rate limit defaults', () => {
    expect(config.rateLimit.api).toBe(100);
    expect(config.rateLimit.upload).toBe(10);
    expect(config.rateLimit.diag).toBe(5);
  });

  it('has youtube proxy path', () => {
    expect(config.youtube.proxyPath).toBe('/api/youtube');
  });
});
