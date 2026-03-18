jest.mock('../../config/prisma');
jest.mock('../../utils/auditLog');

const prisma = require('../../config/prisma');
const auditLog = require('../../utils/auditLog');
const authController = require('../../controllers/auth.controller');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Helper to create mock req/res/next
const mockReqResNext = (body = {}, user = null) => {
  const req = { body, user, ip: '127.0.0.1', headers: {} };
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  };
  const next = jest.fn();
  return { req, res, next };
};

describe('Auth Controller', () => {
  describe('login', () => {
    const validUser = {
      id: 'user-uuid-123',
      username: 'testadmin',
      email: 'admin@test.com',
      passwordHash: null,
      firstName: 'Test',
      lastName: 'Admin',
      isActive: true,
      lastLogin: null,
      role: { id: 1, name: 'admin' },
    };

    beforeAll(async () => {
      // Generate a real bcrypt hash for 'password123'
      validUser.passwordHash = await bcrypt.hash('password123', 10);
    });

    it('returns 200 with token on valid credentials', async () => {
      prisma.user.findUnique.mockResolvedValue(validUser);
      prisma.user.update.mockResolvedValue(validUser);
      auditLog.mockResolvedValue(undefined);

      const { req, res, next } = mockReqResNext({
        email: 'admin@test.com',
        password: 'password123',
      });
      await authController.login(req, res, next);

      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ token: expect.any(String) }));
    });

    it('returns 401 on wrong password', async () => {
      prisma.user.findUnique.mockResolvedValue(validUser);

      const { req, res, next } = mockReqResNext({
        email: 'admin@test.com',
        password: 'wrongpassword',
      });
      await authController.login(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.any(String) }));
    });

    it('returns 401 when user not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({
        email: 'nobody@test.com',
        password: 'password123',
      });
      await authController.login(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('returns 403 for inactive user', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...validUser, isActive: false });

      const { req, res, next } = mockReqResNext({
        email: 'admin@test.com',
        password: 'password123',
      });
      await authController.login(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
    });

    it('calls next(err) on unexpected DB error', async () => {
      const dbError = new Error('DB connection failed');
      prisma.user.findUnique.mockRejectedValue(dbError);

      const { req, res, next } = mockReqResNext({
        email: 'admin@test.com',
        password: 'password123',
      });
      await authController.login(req, res, next);

      expect(next).toHaveBeenCalledWith(dbError);
    });
  });

  describe('getMe', () => {
    it('returns current user profile', async () => {
      const user = {
        id: 'user-uuid-123',
        username: 'testadmin',
        email: 'admin@test.com',
        firstName: 'Test',
        lastName: 'Admin',
        isActive: true,
        lastLogin: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        role: { id: 1, name: 'admin' },
      };
      prisma.user.findUnique.mockResolvedValue(user);

      const req = { user: { id: user.id } };
      const res = { json: jest.fn() };
      const next = jest.fn();

      await authController.getMe(req, res, next);

      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ email: 'admin@test.com' }));
    });

    it('calls next(err) when user not found (no null-guard in controller)', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const req = { user: { id: 'missing-id' } };
      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      const next = jest.fn();

      await authController.getMe(req, res, next);

      // Controller has no null-check; accessing null.id throws TypeError → next(err)
      expect(next).toHaveBeenCalledWith(expect.any(TypeError));
    });
  });
});
