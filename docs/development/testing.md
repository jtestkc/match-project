# Testing Guide

**Last Updated:** 2026-08-27

## Overview

The BEAT-Match backend has a comprehensive test suite using Vitest. Tests cover authentication, WebSocket handling, cognitive matching, spark engine, moderation, session management, and data operations.

## Test Structure

```
packages/backend/src/__tests__/
|-- auth.test.js              # JWT auth, register, login
|-- auth.integration.test.js   # Auth + DB integration
|-- cognitive.test.js          # Cognitive profile and matching
|-- config.test.js             # Configuration validation
|-- dmca.test.js               # DMCA takedown logic
|-- goldenHour.test.js         # Golden Hour scheduler
|-- harmonicMatch.test.js      # Similarity matching algorithm
|-- sessionStore.test.js       # Session store operations
|-- songDrops.test.js          # Song drop creation and claiming
|-- sparkEngine.test.js        # Spark phases and vibe drops
|-- sparks.integration.test.js # Sparks + DB integration
|-- stats.test.js              # User statistics and streaks
|-- sweeper.test.js            # Stale session cleanup
|-- userStats.integration.test.js # User stats + DB
|-- viral.test.js              # Viral features and share cards
|-- ws-handshake.test.js       # WebSocket authentication handshake
|-- ws-session.e2e.test.js     # WebSocket session lifecycle (e2e)
|-- helpers/
|   |-- fakeDb.js              # Mock database for tests
|   |-- harness.js             # Test harness (session, ws client)
```

## Running Tests

### All Tests

```bash
cd packages/backend && npm test
```

### Specific Test File

```bash
cd packages/backend && npx vitest run src/__tests__/auth.test.js
```

### Watch Mode (Development)

```bash
cd packages/backend && npx vitest watch
```

### Test with Coverage

```bash
cd packages/backend && npx vitest run --coverage
```

### Run All Workspace Tests

```bash
npm test --workspaces
```

## Test Categories

| Category | Test Files | Description |
|----------|-----------|-------------|
| Unit | *.test.js (standalone) | Test individual modules in isolation |
| Integration | *.integration.test.js | Test modules with mock DB |
| E2E | *.e2e.test.js | Test WebSocket session lifecycle |

## Test Helpers

### fakeDb.js

Provides a mock database with in-memory storage for tests. Supports query, connect, and initDb methods.

### harness.js

Provides a test harness with: createSession, connectWs, closeWs, send, recv methods.

## Writing Tests

### Test File Naming

| Pattern | Type |
|--------|------|
| *.test.js | Unit test |
| *.integration.test.js | Integration test |
| *.e2e.test.js | End-to-end test |

### Test Structure

```javascript
const { describe, it, expect, beforeEach, afterEach } = require('vitest');
const fakeDb = require('../helpers/fakeDb');

describe('module name', () => {
  beforeEach(() => {
    fakeDb.reset();
  });

  afterEach(() => {
    // cleanup
  });

  it('should do something', async () => {
    // Arrange
    // Act
    // Assert
    expect(result).toBe(true);
  });
});
```

## CI Testing

The GitHub Actions workflow (deploy.yml) includes security audit, frontend build verification, and Docker image builds for ARM64. The CI does not currently run the backend test suite.

## Related Documents

- [Development Setup](setup.md)
- [Agentic Workflow](workflow.md)
- [Debugging Guide](debugging.md)