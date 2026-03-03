// Global test setup — runs after Jest environment is initialized
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-do-not-use-in-production';
process.env.JWT_EXPIRES_IN = '24h';

// Silence console.error noise from expected errors in tests
const originalError = console.error;
beforeAll(() => {
  console.error = (...args) => {
    const msg = args[0]?.toString() || '';
    // Suppress known noisy Prisma/Express test output
    if (msg.includes('PrismaClientKnownRequestError') || msg.includes('prisma')) return;
    originalError.call(console, ...args);
  };
});

afterAll(() => {
  console.error = originalError;
});

// Reset all mocks between tests (includes resetting the prisma deep mock)
const { mockReset } = require('jest-mock-extended');
afterEach(() => {
  jest.clearAllMocks();
  try {
    const prisma = require('../config/prisma');
    mockReset(prisma);
  } catch {
    // prisma may not be loaded in every suite — safe to ignore
  }
});
