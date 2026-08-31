const sparkEngine = require('../sparkEngine');

describe('Spark Engine', () => {
  beforeEach(() => {
    const { createSpark } = sparkEngine;
    // reset internal state by clearing via reference - not ideal but works for tests
  });

  it('creates a spark in blindfold phase', () => {
    const spark = sparkEngine.createSpark('a', 'Alice', 'b', 'Bob');
    expect(spark.phase).toBe('blindfold');
    expect(spark.userA.id).toBe('a');
    expect(spark.userB.id).toBe('b');
    expect(spark.clip.videoId).toBeTruthy();
  });

  it('advances to reveal after blindfold duration', () => {
    const spark = sparkEngine.createSpark('a', 'Alice', 'b', 'Bob');
    spark.phaseStartedAt = Date.now() - 20000;
    const result = sparkEngine.advancePhase(spark.id);
    expect(result.phase).toBe('reveal');
    expect(result.revealedAt).toBeTruthy();
  });

  it('submits vibe drops in reveal phase', () => {
    const spark = sparkEngine.createSpark('a', 'Alice', 'b', 'Bob');
    spark.phase = 'reveal';

    let result = sparkEngine.submitVibeDrop(spark.id, 'a', 'fire');
    expect(result.success).toBe(true);
    expect(spark.userA.vibeDrop).toBe('fire');

    result = sparkEngine.submitVibeDrop(spark.id, 'b', 'heart');
    expect(result.success).toBe(true);
  });

  it('rejects vibe drops in blindfold phase', () => {
    const spark = sparkEngine.createSpark('a', 'Alice', 'b', 'Bob');
    const result = sparkEngine.submitVibeDrop(spark.id, 'a', 'fire');
    expect(result.error).toMatch(/reveal/);
  });

  it('rejects invalid vibe drops', () => {
    const spark = sparkEngine.createSpark('a', 'Alice', 'b', 'Bob');
    spark.phase = 'reveal';
    const result = sparkEngine.submitVibeDrop(spark.id, 'a', 'nope');
    expect(result.error).toMatch(/invalid/i);
  });

  it('processes mutual extend decisions', () => {
    const spark = sparkEngine.createSpark('a', 'Alice', 'b', 'Bob');
    spark.phase = 'reveal';

    sparkEngine.submitDecision(spark.id, 'a', 'extend');
    expect(spark.phase).toBe('extension');

    const result = sparkEngine.submitDecision(spark.id, 'b', 'extend');
    expect(result.success).toBe(true);
    expect(spark.phase === 'matched' || spark.phase === 'extension').toBe(true);
  });

  it('rejects decision from non-participant', () => {
    const spark = sparkEngine.createSpark('a', 'Alice', 'b', 'Bob');
    const result = sparkEngine.submitDecision(spark.id, 'c', 'extend');
    expect(result.error).toMatch(/not part/i);
  });

  it('returns null state for non-participant', () => {
    const spark = sparkEngine.createSpark('a', 'Alice', 'b', 'Bob');
    const state = sparkEngine.getSparkState(spark.id, 'c');
    expect(state).toBeNull();
  });

  it('returns blindfold-only state for participant in blindfold', () => {
    const spark = sparkEngine.createSpark('a', 'Alice', 'b', 'Bob');
    const state = sparkEngine.getSparkState(spark.id, 'a');
    expect(state.phase).toBe('blindfold');
    expect(state.clip).toBeTruthy();
    expect(state.other).toBeUndefined();
    expect(state.you.id).toBe('a');
  });

  it('returns revealed state after blindfold expires', () => {
    const spark = sparkEngine.createSpark('a', 'Alice', 'b', 'Bob');
    spark.phaseStartedAt = Date.now() - 20000;
    const state = sparkEngine.getSparkState(spark.id, 'a');
    expect(state.phase).toBe('reveal');
    expect(state.other).toBeTruthy();
    expect(state.other.username).toBe('Bob');
  });
});
