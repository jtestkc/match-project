const sweeper = require('../sweeper');

describe('sweeper', () => {
  it('start and stop do not throw', () => {
    const sessions = new Map();
    expect(() => sweeper.start(sessions)).not.toThrow();
    expect(() => sweeper.stop()).not.toThrow();
    expect(() => sweeper.stop()).not.toThrow();
  });

  it('is idempotent on multiple starts', () => {
    const sessions = new Map();
    sweeper.start(sessions);
    sweeper.start(sessions); // should not create second timer
    sweeper.stop();
  });
});
