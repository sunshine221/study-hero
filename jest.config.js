module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/api/tests/**/*.test.js'],
  setupFilesAfterEnv: ['<rootDir>/api/tests/setup.js'],
  collectCoverageFrom: [
    'api/**/*.js',
    '!api/tests/**',
    '!api/node_modules/**',
    '!api/config/supabase.js'
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html']
};