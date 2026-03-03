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

afterEach(() => {
  jest.clearAllMocks();
});

afterAll(() => {
  console.error = originalError;
});
