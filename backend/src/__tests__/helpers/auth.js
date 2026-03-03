const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key-do-not-use-in-production';

/**
 * Generate a test JWT token for use in supertest requests.
 * Payload matches what auth.controller.js generates: { userId }.
 * The auth middleware does a DB lookup by decoded.userId — mock prisma.user.findUnique
 * in your test to return a user with this ID.
 * @param {string} userId
 * @param {'admin'|'manager'|'staff'} role
 * @returns {string} JWT token string
 */
function generateToken(userId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', role = 'admin') {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '1h' });
}

/**
 * Returns an Authorization header object for supertest.
 */
function authHeader(userId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', role = 'admin') {
  return { Authorization: `Bearer ${generateToken(userId, role)}` };
}

/**
 * Returns a mock user object that prisma.user.findUnique should return.
 */
function mockUser(overrides = {}) {
  return {
    id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
    username: 'testadmin',
    email: 'admin@test.com',
    passwordHash: '$2a$12$hashedpassword',
    firstName: 'Test',
    lastName: 'Admin',
    isActive: true,
    lastLogin: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    role: { id: 1, name: 'admin' },
    roleId: 1,
    ...overrides,
  };
}

module.exports = { generateToken, authHeader, mockUser };

