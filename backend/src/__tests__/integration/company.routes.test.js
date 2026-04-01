'use strict';

const request = require('supertest');

jest.mock('../../config/prisma');
jest.mock('../../utils/auditLog');

const prisma = require('../../config/prisma');
const auditLog = require('../../utils/auditLog');
const { authHeader, mockUser } = require('../helpers/auth');
const app = require('../../app');

const mockCompany = (overrides = {}) => ({
  id: 1,
  name: 'Lavie Holdings',
  code: 'LAVIE',
  description: 'Primary company',
  isActive: true,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
  _count: { departments: 2, users: 8 },
  departments: [{ id: 1, name: 'Engineering', code: 'ENG' }],
  ...overrides,
});

describe('Company routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
    prisma.user.findUnique.mockResolvedValue(mockUser());
  });

  describe('GET /api/companies', () => {
    it('returns 200 with company list', async () => {
      prisma.company.findMany.mockResolvedValue([mockCompany()]);
      prisma.company.count.mockResolvedValue(1);

      const res = await request(app).get('/api/companies').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('data');
      expect(res.body.data[0]).toMatchObject({ name: 'Lavie Holdings', code: 'LAVIE' });
    });

    it('returns 401 without auth', async () => {
      const res = await request(app).get('/api/companies');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/companies/:id', () => {
    it('returns company details', async () => {
      prisma.company.findUnique.mockResolvedValue(
        mockCompany({
          _count: { departments: 2, employees: 8 },
        }),
      );
      prisma.transaction.groupBy.mockResolvedValue([]);

      const res = await request(app).get('/api/companies/1').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: 1, name: 'Lavie Holdings' });
    });

    it('returns 404 when not found', async () => {
      prisma.company.findUnique.mockResolvedValue(null);

      const res = await request(app).get('/api/companies/999').set(authHeader());

      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/companies', () => {
    it('creates company for admin', async () => {
      prisma.company.create.mockResolvedValue(mockCompany());

      const res = await request(app)
        .post('/api/companies')
        .set(authHeader())
        .send({ name: 'Lavie Holdings', code: 'LAVIE', description: 'Primary company' });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('message', 'Company created.');
    });

    it('returns 403 for staff role', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser({ role: { name: 'staff' } }));

      const res = await request(app)
        .post('/api/companies')
        .set(authHeader('user-1', 'staff'))
        .send({ name: 'Lavie Holdings', code: 'LAVIE' });

      expect(res.status).toBe(403);
    });
  });

  describe('PUT /api/companies/:id', () => {
    it('updates company', async () => {
      prisma.company.findUnique.mockResolvedValue(mockCompany());
      prisma.company.update.mockResolvedValue(mockCompany({ name: 'Lavie Group' }));

      const res = await request(app)
        .put('/api/companies/1')
        .set(authHeader())
        .send({ name: 'Lavie Group' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('message', 'Company updated.');
    });

    it('returns 404 when company does not exist', async () => {
      prisma.company.findUnique.mockResolvedValue(null);

      const res = await request(app)
        .put('/api/companies/999')
        .set(authHeader())
        .send({ name: 'X' });

      expect(res.status).toBe(404);
    });
  });

  describe('PATCH /api/companies/:id', () => {
    it('archives company', async () => {
      prisma.company.findUnique.mockResolvedValue(mockCompany());
      prisma.company.update.mockResolvedValue(mockCompany({ isActive: false }));

      const res = await request(app).patch('/api/companies/1').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('message', 'Company archived.');
    });
  });

  describe('PUT /api/companies/:id/restore', () => {
    it('restores company', async () => {
      prisma.company.findUnique.mockResolvedValue(mockCompany({ isActive: false }));
      prisma.company.update.mockResolvedValue(mockCompany({ isActive: true }));

      const res = await request(app).put('/api/companies/1/restore').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('message', 'Company restored.');
    });
  });
});
