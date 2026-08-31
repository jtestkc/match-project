'use strict';

// Hermetic test harness for integration tests.
//
// vitest's `vi.mock` only intercepts ESM `import`, not CommonJS `require()`
// (vitest docs: static imports are transformed, require calls are not; see
// github.com/vitest-dev/vitest discussion #3134). The production modules
// under test (routes.js -> auth.js -> db.js) are loaded via `require`, so
// vi.mock cannot reach them. Instead we pre-populate Node's require.cache
// with the in-memory fake BEFORE the routes module graph is first loaded.
//
// MUST be called before `require('../routes')` in every integration test.

const fakeDb = require('./fakeDb');

const DB_PATH = require.resolve('../../db');

function installFakeDb() {
  const current = require.cache[DB_PATH];
  if (!current || current.exports !== fakeDb) {
    require.cache[DB_PATH] = {
      id: DB_PATH,
      filename: DB_PATH,
      loaded: true,
      exports: fakeDb,
    };
  }
  return fakeDb;
}

module.exports = { installFakeDb, fakeDb };
