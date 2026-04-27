/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/src/__tests__/**/*.test.js'],
  testPathIgnorePatterns: ['/node_modules/', '/dist/'],
  transformIgnorePatterns: [],
  moduleNameMapper: {
    '^exceljs$': '<rootDir>/src/__tests__/__mocks__/exceljs.js',
  },
  setupFilesAfterEnv: ['./src/__tests__/setup.js'],
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/database/**',
    '!src/config/swagger.js',
    '!src/server.js',
  ],
  coverageReporters: ['text', 'lcov', 'html'],
  coverageDirectory: 'coverage',
  verbose: true,
  testTimeout: 10000,
  maxWorkers: '50%',
  forceExit: true,
  detectOpenHandles: false,
};
