'use strict';

/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  // Run tests serially — avoids mock interference between files
  runInBand: true,
  // Env vars available to all tests without a .env file
  testEnvironmentOptions: {},
  setupFiles: ['<rootDir>/tests/setup.js'],
  // Show individual test names in output
  verbose: true,
  // Fail fast on first suite failure
  bail: false,
  // Coverage (optional: run with --coverage flag)
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/server.js',   // entry point, not unit-testable
    '!src/config/db.js', // mocked in tests
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov'],
};
