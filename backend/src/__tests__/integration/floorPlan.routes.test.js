'use strict';

const request = require('supertest');

jest.mock('../../config/prisma');
jest.mock('../../utils/auditLog');

const prisma = require('../../config/prisma');
const auditLog = require('../../utils/auditLog');
const { authHeader, mockUser } = require('../helpers/auth');
const app = require('../../app');

const mockFloorPlan = (overrides = {}) => ({
  id: 1,
  companyId: 1,
  name: 'HQ Floor 2',
  floor: 2,
  width: 1200,
  height: 800,
  bgImageUrl: null,
  isActive: true,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-02'),
  company: { id: 1, name: 'Acme Corp', code: 'ACME' },
  _count: { zones: 2 },
  ...overrides,
});

describe('Floor plan routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
    prisma.user.findUnique.mockResolvedValue(mockUser());
  });

  describe('GET /api/floor-plans', () => {
    it('returns paginated floor plans', async () => {
      prisma.floorPlan.count.mockResolvedValue(1);
      prisma.floorPlan.findMany.mockResolvedValue([mockFloorPlan()]);

      const res = await request(app).get('/api/floor-plans').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0]).toMatchObject({
        id: 1,
        name: 'HQ Floor 2',
        company_id: 1,
        company_name: 'Acme Corp',
      });
      expect(res.body.pagination.total).toBe(1);
    });
  });

  describe('GET /api/floor-plans/:id', () => {
    it('returns 404 when floor plan is missing', async () => {
      prisma.floorPlan.findUnique.mockResolvedValue(null);

      const res = await request(app).get('/api/floor-plans/999').set(authHeader());

      expect(res.status).toBe(404);
      expect(res.body.error).toMatch(/not found/i);
    });
  });

  describe('PATCH /api/floor-seats/:id/assign', () => {
    it('returns 400 when assigned employee department mismatches zone department', async () => {
      prisma.floorSeat.findUnique.mockResolvedValue({
        id: 3,
        zoneId: 1,
        employeeId: null,
        label: 'A-03',
        x: 30,
        y: 30,
        status: 'empty',
        createdAt: new Date(),
        updatedAt: new Date(),
        zone: {
          id: 1,
          floorPlanId: 1,
          label: 'IT Zone',
          departmentId: 2,
          department: { id: 2, name: 'IT', code: 'IT' },
          floorPlan: { id: 1, companyId: 1 },
        },
        employee: null,
      });

      prisma.employee.findUnique.mockResolvedValue({
        id: 77,
        companyId: 1,
        departmentId: 9,
        isActive: true,
        employeeCode: 'EMP-77',
        firstName: 'Sam',
        lastName: 'Mismatch',
      });

      const res = await request(app)
        .patch('/api/floor-seats/3/assign')
        .set(authHeader())
        .send({ employee_id: 77 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/department/i);
    });
  });

  describe('GET /api/floor-seats/:id/materials', () => {
    it('returns empty materials summary when seat has no employee', async () => {
      prisma.floorSeat.findUnique.mockResolvedValue({
        id: 10,
        zoneId: 1,
        employeeId: null,
        label: 'B-10',
        x: 10,
        y: 10,
        status: 'empty',
        createdAt: new Date(),
        updatedAt: new Date(),
        zone: {
          id: 1,
          floorPlanId: 1,
          label: 'IT Zone',
          departmentId: 2,
          department: { id: 2, name: 'IT', code: 'IT' },
          floorPlan: {
            id: 1,
            companyId: 1,
            company: { id: 1, name: 'Acme Corp', code: 'ACME' },
          },
        },
        employee: null,
      });

      const res = await request(app).get('/api/floor-seats/10/materials').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body.employee).toBeNull();
      expect(res.body.issued_material_count).toBe(0);
      expect(res.body.issued_materials).toEqual([]);
    });
  });
});
