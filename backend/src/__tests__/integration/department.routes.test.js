'use strict';

const request = require('supertest');

jest.mock('../../config/prisma');
jest.mock('../../utils/auditLog');

const prisma = require('../../config/prisma');
const auditLog = require('../../utils/auditLog');
const { authHeader, mockUser } = require('../helpers/auth');
const app = require('../../app');

const mockDept = (overrides = {}) => ({
  id: 1,
  name: 'Engineering',
  code: 'ENG',
  description: 'Engineering department',
  isActive: true,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
  _count: { transactions: 5 },
  ...overrides,
});

describe('Department routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
    prisma.user.findUnique.mockResolvedValue(mockUser());
  });

  // ---------------------------------------------------------------------------
  // GET /api/departments
  // ---------------------------------------------------------------------------
  describe('GET /api/departments', () => {
    it('returns 200 with department list', async () => {
      prisma.department.findMany.mockResolvedValue([mockDept()]);
      prisma.department.count.mockResolvedValue(1);

      const res = await request(app)
        .get('/api/departments')
        .set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body.data[0]).toMatchObject({ name: 'Engineering', code: 'ENG' });
    });

    it('returns 401 without token', async () => {
      const res = await request(app).get('/api/departments');
      expect(res.status).toBe(401);
    });
  });

  // ---------------------------------------------------------------------------
  // GET /api/departments/:id
  // ---------------------------------------------------------------------------
  describe('GET /api/departments/:id', () => {
    it('returns a department', async () => {
      prisma.department.findUnique.mockResolvedValue(mockDept());

      const res = await request(app)
        .get('/api/departments/1')
        .set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: 1, name: 'Engineering' });
    });

    it('returns 404 when not found', async () => {
      prisma.department.findUnique.mockResolvedValue(null);

      const res = await request(app)
        .get('/api/departments/9999')
        .set(authHeader());

      expect(res.status).toBe(404);
    });
  });

  // ---------------------------------------------------------------------------
  // POST /api/departments
  // ---------------------------------------------------------------------------
  describe('POST /api/departments', () => {
    it('creates a department (admin)', async () => {
      prisma.department.create.mockResolvedValue(mockDept());

      const res = await request(app)
        .post('/api/departments')
        .set(authHeader())
        .send({ name: 'Engineering', code: 'ENG' });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('message');
    });

    it('returns 400 when name is missing', async () => {
      const res = await request(app)
        .post('/api/departments')
        .set(authHeader())
        .send({ code: 'ENG' });

      expect(res.status).toBe(400);
    });

    it('returns 403 for staff role', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser({ role: { name: 'staff' } }));

      const res = await request(app)
        .post('/api/departments')
        .set(authHeader('user-1', 'staff'))
        .send({ name: 'Engineering', code: 'ENG' });

      expect(res.status).toBe(403);
    });
  });

  // ---------------------------------------------------------------------------
  // PUT /api/departments/:id
  // ---------------------------------------------------------------------------
  describe('PUT /api/departments/:id', () => {
    it('updates a department', async () => {
      prisma.department.findUnique.mockResolvedValue(mockDept());
      prisma.department.update.mockResolvedValue(mockDept({ name: 'Engineering Updated' }));

      const res = await request(app)
        .put('/api/departments/1')
        .set(authHeader())
        .send({ name: 'Engineering Updated' });

      expect(res.status).toBe(200);
    });

    it('returns 404 when not found', async () => {
      prisma.department.findUnique.mockResolvedValue(null);

      const res = await request(app)
        .put('/api/departments/9999')
        .set(authHeader())
        .send({ name: 'X' });

      expect(res.status).toBe(404);
    });
  });

  // ---------------------------------------------------------------------------
  // DELETE /api/departments/:id
  // ---------------------------------------------------------------------------
  describe('DELETE /api/departments/:id', () => {
    it('deactivates a department with no linked transactions', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser());
      prisma.department.findUnique.mockResolvedValue(mockDept());
      prisma.transaction.count.mockResolvedValue(0);
      prisma.department.update.mockResolvedValue(mockDept({ isActive: false }));

      const res = await request(app)
        .patch('/api/departments/1')
        .set(authHeader());

      expect(res.status).toBe(200);
    });

    it('returns 400 when department has linked transactions', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser());
      prisma.department.findUnique.mockResolvedValue(mockDept());
      prisma.transaction.count.mockResolvedValue(3);

      const res = await request(app)
        .patch('/api/departments/1')
        .set(authHeader());

      expect(res.status).toBe(400);
    });

    it('returns 404 when not found', async () => {
      prisma.department.findUnique.mockResolvedValue(null);

      const res = await request(app)
        .patch('/api/departments/1')
        .set(authHeader());

      expect(res.status).toBe(404);
    });
  });
});
