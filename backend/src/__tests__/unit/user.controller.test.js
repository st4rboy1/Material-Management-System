'use strict';

jest.mock('../../config/prisma');
jest.mock('../../utils/auditLog');

const prisma = require('../../config/prisma');
const auditLog = require('../../utils/auditLog');
const bcrypt = require('bcryptjs');
const controller = require('../../controllers/user.controller');

const mockReqResNext = (
  body = {},
  params = {},
  query = {},
  user = { id: 'user-1', role: 'admin' },
) => {
  const req = { body, params, query, user };
  const res = { json: jest.fn(), status: jest.fn().mockReturnThis() };
  const next = jest.fn();
  return { req, res, next };
};

const mockUserRecord = (overrides = {}) => ({
  id: 'user-2',
  username: 'jdoe',
  email: 'jdoe@test.com',
  passwordHash: '$2a$12$hashedpassword',
  firstName: 'John',
  lastName: 'Doe',
  avatarUrl: null,
  isActive: true,
  lastLogin: null,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
  role: { id: 3, name: 'staff' },
  roleId: 3,
  ...overrides,
});

describe('user.controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
  });

  // ---------------------------------------------------------------------------
  // getAll
  // ---------------------------------------------------------------------------
  describe('getAll', () => {
    it('returns paginated users', async () => {
      const user = mockUserRecord();
      prisma.user.findMany.mockResolvedValue([user]);
      prisma.user.count.mockResolvedValue(1);

      const { req, res, next } = mockReqResNext({}, {}, { page: '1', limit: '20' });
      await controller.getAll(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({ id: 'user-2', username: 'jdoe', email: 'jdoe@test.com' }),
          ]),
          pagination: expect.objectContaining({ total: 1, page: 1 }),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('filters by role', async () => {
      prisma.user.findMany.mockResolvedValue([]);
      prisma.user.count.mockResolvedValue(0);

      const { req, res, next } = mockReqResNext({}, {}, { role: 'admin' });
      await controller.getAll(req, res, next);

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ role: { name: 'admin' } }),
        }),
      );
    });

    it('returns archived users when show_archived=true', async () => {
      prisma.user.findMany.mockResolvedValue([]);
      prisma.user.count.mockResolvedValue(0);

      const { req, res, next } = mockReqResNext({}, {}, { show_archived: 'true' });
      await controller.getAll(req, res, next);

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ isActive: false }) }),
      );
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.user.findMany.mockRejectedValue(err);
      prisma.user.count.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getAll(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getById
  // ---------------------------------------------------------------------------
  describe('getById', () => {
    it('returns user when found', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUserRecord());

      const { req, res, next } = mockReqResNext({}, { id: 'user-2' });
      await controller.getById(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'user-2', username: 'jdoe', role: 'staff' }),
      );
    });

    it('returns 404 when not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: 'missing' });
      await controller.getById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'User not found.' });
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.user.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: 'user-2' });
      await controller.getById(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // create
  // ---------------------------------------------------------------------------
  describe('create', () => {
    it('creates a user and returns 201', async () => {
      const created = mockUserRecord({ id: 'new-user' });
      prisma.user.findFirst.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(created);

      const body = {
        username: 'jdoe',
        email: 'jdoe@test.com',
        password: 'securepass123',
        first_name: 'John',
        last_name: 'Doe',
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'User created.' }));
      expect(auditLog).toHaveBeenCalled();
    });

    it('returns 400 when required fields missing', async () => {
      const { req, res, next } = mockReqResNext({ username: 'jdoe' });
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ error: expect.stringContaining('required') }),
      );
    });

    it('returns 409 when user already exists', async () => {
      prisma.user.findFirst.mockResolvedValue(mockUserRecord());

      const body = {
        username: 'jdoe',
        email: 'jdoe@test.com',
        password: 'securepass123',
        first_name: 'John',
        last_name: 'Doe',
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(409);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ error: expect.stringContaining('already exists') }),
      );
    });

    it('passes DB errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.user.findFirst.mockResolvedValue(null);
      prisma.user.create.mockRejectedValue(err);

      const body = {
        username: 'jdoe',
        email: 'jdoe@test.com',
        password: 'pass',
        first_name: 'John',
        last_name: 'Doe',
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // update
  // ---------------------------------------------------------------------------
  describe('update', () => {
    it('updates and returns the user (admin editing another user)', async () => {
      const existing = mockUserRecord();
      const updated = mockUserRecord({ firstName: 'Jane' });
      prisma.user.findUnique.mockResolvedValue(existing);
      prisma.user.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext({ first_name: 'Jane' }, { id: 'user-2' });
      await controller.update(req, res, next);

      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'User updated.' }));
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'UPDATE',
        'user',
        'user-2',
        existing,
        updated,
        req,
      );
    });

    it('allows user to update their own profile', async () => {
      const existing = mockUserRecord({ id: 'user-1', role: { id: 1, name: 'admin' } });
      const updated = mockUserRecord({ id: 'user-1', firstName: 'Updated' });
      prisma.user.findUnique.mockResolvedValue(existing);
      prisma.user.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext({ first_name: 'Updated' }, { id: 'user-1' });
      await controller.update(req, res, next);

      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'User updated.' }));
    });

    it('returns 404 when user not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({ first_name: 'X' }, { id: 'missing' });
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'User not found.' });
    });

    it('returns 403 when staff tries to edit another user', async () => {
      const existing = mockUserRecord();
      prisma.user.findUnique.mockResolvedValue(existing);

      const { req, res, next } = mockReqResNext(
        { first_name: 'X' },
        { id: 'user-2' },
        {},
        { id: 'user-1', role: 'staff' },
      );
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Staff can only update their own profile.',
      });
    });

    it('returns 403 when manager tries to edit admin account', async () => {
      const existing = mockUserRecord({ role: { id: 1, name: 'admin' } });
      prisma.user.findUnique.mockResolvedValue(existing);

      const { req, res, next } = mockReqResNext(
        { first_name: 'X' },
        { id: 'user-2' },
        {},
        { id: 'user-1', role: 'manager' },
      );
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Managers cannot edit admin accounts.',
      });
    });

    it('returns 403 when non-admin tries to change roles', async () => {
      const existing = mockUserRecord();
      prisma.user.findUnique.mockResolvedValue(existing);

      const { req, res, next } = mockReqResNext(
        { role_id: 1 },
        { id: 'user-2' },
        {},
        { id: 'user-1', role: 'manager' },
      );
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Only admins can change user roles.',
      });
    });

    it('returns 403 when admin tries to change their own role', async () => {
      const existing = mockUserRecord({ id: 'user-1', role: { id: 1, name: 'admin' } });
      prisma.user.findUnique.mockResolvedValue(existing);

      const { req, res, next } = mockReqResNext(
        { role_id: 3 },
        { id: 'user-1' },
        {},
        { id: 'user-1', role: 'admin' },
      );
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Admin cannot change their own role.',
      });
    });

    it('returns 403 when staff tries to change user status', async () => {
      const existing = mockUserRecord({ id: 'user-1' });
      prisma.user.findUnique.mockResolvedValue(existing);

      // Staff updating their own profile with is_active
      const { req, res, next } = mockReqResNext(
        { is_active: false },
        { id: 'user-1' },
        {},
        { id: 'user-1', role: 'staff' },
      );
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Only admins/managers can change user status.',
      });
    });

    it('hashes password when provided', async () => {
      const existing = mockUserRecord();
      const updated = mockUserRecord({ passwordHash: 'newhash' });
      prisma.user.findUnique.mockResolvedValue(existing);
      prisma.user.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext({ password: 'newpassword123' }, { id: 'user-2' });
      await controller.update(req, res, next);

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            passwordHash: expect.any(String),
          }),
        }),
      );
      // Verify the hash is a bcrypt hash (not the raw password)
      const passedHash = prisma.user.update.mock.calls[0][0].data.passwordHash;
      expect(passedHash).not.toBe('newpassword123');
      expect(await bcrypt.compare('newpassword123', passedHash)).toBe(true);
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.user.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({ first_name: 'X' }, { id: 'user-2' });
      await controller.update(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // archive (deactivate)
  // ---------------------------------------------------------------------------
  describe('archive', () => {
    it('deactivates a user', async () => {
      const target = mockUserRecord();
      prisma.user.findUnique.mockResolvedValue(target);
      prisma.user.updateMany.mockResolvedValue({ count: 1 });

      const { req, res, next } = mockReqResNext({}, { id: 'user-2' });
      await controller.archive(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ message: 'User deactivated.' });
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'DEACTIVATE',
        'user',
        'user-2',
        null,
        null,
        req,
      );
    });

    it('returns 400 when trying to deactivate self', async () => {
      const { req, res, next } = mockReqResNext({}, { id: 'user-1' });
      await controller.archive(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Cannot deactivate your own account.',
      });
    });

    it('returns 403 when manager tries to deactivate admin', async () => {
      const target = mockUserRecord({ id: 'admin-1', role: { id: 1, name: 'admin' } });
      prisma.user.findUnique.mockResolvedValue(target);

      const { req, res, next } = mockReqResNext(
        {},
        { id: 'admin-1' },
        {},
        { id: 'user-1', role: 'manager' },
      );
      await controller.archive(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Managers cannot deactivate admin accounts.',
      });
    });

    it('returns 404 when user not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.updateMany.mockResolvedValue({ count: 0 });

      const { req, res, next } = mockReqResNext({}, { id: 'missing' });
      await controller.archive(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'User not found.' });
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.user.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: 'user-2' });
      await controller.archive(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getRoles
  // ---------------------------------------------------------------------------
  describe('getRoles', () => {
    it('returns all roles', async () => {
      const roles = [
        { id: 1, name: 'admin', description: 'Administrator', createdAt: new Date() },
        { id: 2, name: 'manager', description: 'Manager', createdAt: new Date() },
        { id: 3, name: 'staff', description: 'Staff', createdAt: new Date() },
      ];
      prisma.role.findMany.mockResolvedValue(roles);

      const { req, res, next } = mockReqResNext();
      await controller.getRoles(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ id: 1, name: 'admin' }),
          expect.objectContaining({ id: 2, name: 'manager' }),
          expect.objectContaining({ id: 3, name: 'staff' }),
        ]),
      );
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.role.findMany.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext();
      await controller.getRoles(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });
});
