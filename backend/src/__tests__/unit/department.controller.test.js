'use strict';

jest.mock('../../config/prisma');
jest.mock('../../utils/auditLog');

const prisma = require('../../config/prisma');
const auditLog = require('../../utils/auditLog');
const controller = require('../../controllers/department.controller');

const mockReqResNext = (
  body = {},
  params = {},
  query = {},
  user = { id: 'user-1', role: { name: 'admin' } },
) => {
  const req = { body, params, query, user };
  const res = { json: jest.fn(), status: jest.fn().mockReturnThis() };
  const next = jest.fn();
  return { req, res, next };
};

const mockDepartment = (overrides = {}) => ({
  id: 1,
  name: 'Engineering',
  code: 'ENG',
  companyId: 1,
  company: { id: 1, name: 'Lavie Holdings', code: 'LAVIE' },
  description: 'Engineering department',
  isActive: true,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
  _count: { transactions: 5, employees: 2 },
  ...overrides,
});

describe('department.controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
    prisma.company.findUnique.mockResolvedValue({ id: 1, name: 'Lavie Holdings', code: 'LAVIE' });
    prisma.employee.findMany.mockResolvedValue([]);
  });

  // ---------------------------------------------------------------------------
  // getAll
  // ---------------------------------------------------------------------------
  describe('getAll', () => {
    it('returns paginated active departments', async () => {
      const dept = mockDepartment();
      prisma.department.count.mockResolvedValue(1);
      prisma.department.findMany.mockResolvedValue([dept]);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getAll(req, res, next);

      expect(prisma.department.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ isActive: true }),
        }),
      );
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({
              id: 1,
              name: 'Engineering',
              code: 'ENG',
              is_active: true,
              transaction_count: 5,
              employee_count: 2,
              company_name: 'Lavie Holdings',
            }),
          ]),
          pagination: expect.objectContaining({ total: 1, page: 1 }),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('returns archived departments when show_archived is "true"', async () => {
      prisma.department.count.mockResolvedValue(0);
      prisma.department.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext({}, {}, { show_archived: 'true' });
      await controller.getAll(req, res, next);

      expect(prisma.department.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ isActive: false }),
        }),
      );
    });

    it('applies search filter', async () => {
      prisma.department.count.mockResolvedValue(0);
      prisma.department.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext({}, {}, { search: 'eng' });
      await controller.getAll(req, res, next);

      const call = prisma.department.findMany.mock.calls[0][0];
      expect(call.where.OR).toBeDefined();
      expect(call.where.OR).toHaveLength(2);
    });

    it('applies company_id filter and company_name sort', async () => {
      prisma.department.count.mockResolvedValue(0);
      prisma.department.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext(
        {},
        {},
        { company_id: '1', sort_by: 'company_name', sort_order: 'desc' },
      );
      await controller.getAll(req, res, next);

      expect(prisma.department.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ companyId: 1 }),
          orderBy: { company: { name: 'desc' } },
        }),
      );
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.department.count.mockRejectedValue(err);
      prisma.department.findMany.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getAll(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getById
  // ---------------------------------------------------------------------------
  describe('getById', () => {
    it('returns department when found', async () => {
      const dept = mockDepartment();
      prisma.department.findUnique.mockResolvedValue(dept);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getById(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 1,
          name: 'Engineering',
          transaction_count: 5,
        }),
      );
    });

    it('returns 404 when not found', async () => {
      prisma.department.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.getById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Department not found.' });
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.department.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getById(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // create
  // ---------------------------------------------------------------------------
  describe('create', () => {
    it('creates a department and returns 201', async () => {
      const created = mockDepartment();
      prisma.department.create.mockResolvedValue(created);

      const body = {
        name: 'Engineering',
        code: 'eng',
        company_id: 1,
        description: 'Engineering department',
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(prisma.department.create).toHaveBeenCalledWith({
        data: {
          name: 'Engineering',
          code: 'ENG',
          companyId: 1,
          description: 'Engineering department',
        },
      });
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Department created.' }),
      );
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'CREATE',
        'department',
        created.id,
        null,
        created,
        req,
      );
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('Unique constraint failed');
      prisma.department.create.mockRejectedValue(err);

      const body = { name: 'Dup', code: 'dup', company_id: 1, description: '' };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });

    it('returns 400 when company does not exist', async () => {
      prisma.company.findUnique.mockResolvedValue(null);

      const body = { name: 'Engineering', code: 'eng', company_id: 999, description: '' };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Company not found.' });
      expect(prisma.department.create).not.toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // update
  // ---------------------------------------------------------------------------
  describe('update', () => {
    it('updates and returns the department', async () => {
      const existing = mockDepartment();
      const updated = mockDepartment({ name: 'Updated Eng' });
      prisma.department.findUnique.mockResolvedValue(existing);
      prisma.department.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext({ name: 'Updated Eng' }, { id: '1' });
      await controller.update(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Department updated.' }),
      );
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'UPDATE',
        'department',
        '1',
        existing,
        updated,
        req,
      );
    });

    it('uppercases code when provided', async () => {
      const existing = mockDepartment();
      const updated = mockDepartment({ code: 'NEW' });
      prisma.department.findUnique.mockResolvedValue(existing);
      prisma.department.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext({ code: 'new' }, { id: '1' });
      await controller.update(req, res, next);

      expect(prisma.department.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ code: 'NEW' }),
        }),
      );
    });

    it('updates is_active field', async () => {
      const existing = mockDepartment();
      const updated = mockDepartment({ isActive: false });
      prisma.department.findUnique.mockResolvedValue(existing);
      prisma.department.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext({ is_active: false }, { id: '1' });
      await controller.update(req, res, next);

      expect(prisma.department.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ isActive: false }),
        }),
      );
    });

    it('returns 404 when department not found', async () => {
      prisma.department.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({ name: 'X' }, { id: '999' });
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Department not found.' });
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.department.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({ name: 'X' }, { id: '1' });
      await controller.update(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getDetails
  // ---------------------------------------------------------------------------
  describe('getDetails', () => {
    it('returns department details with issued materials and recent transactions', async () => {
      const dept = mockDepartment();
      prisma.department.findUnique.mockResolvedValue(dept);
      prisma.transaction.groupBy.mockResolvedValue([
        {
          materialId: 10,
          _sum: { quantity: 50 },
          _count: { id: 3 },
          _max: { createdAt: new Date('2025-06-01') },
        },
      ]);
      prisma.material.findMany.mockResolvedValue([
        { id: 10, name: 'Widget', sku: 'SKU-001', unit: 'pcs', unitPrice: 9.99 },
      ]);
      prisma.transaction.findMany.mockResolvedValue([
        {
          id: 100,
          quantity: 5,
          createdAt: new Date('2025-06-01'),
          material: { name: 'Widget', sku: 'SKU-001', unit: 'pcs' },
          performer: { id: 'u1', firstName: 'John', lastName: 'Doe', email: 'john@test.com' },
        },
      ]);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getDetails(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 1,
          name: 'Engineering',
          employee_count: 2,
          company_name: 'Lavie Holdings',
          issued_materials: expect.arrayContaining([
            expect.objectContaining({
              material_id: 10,
              material_name: 'Widget',
              total_issued: 50,
              transaction_count: 3,
            }),
          ]),
          recent_transactions: expect.arrayContaining([
            expect.objectContaining({
              id: 100,
              quantity: 5,
              material_name: 'Widget',
              performer_name: 'John Doe',
            }),
          ]),
        }),
      );
      expect(prisma.employee.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { departmentId: 1, isActive: true } }),
      );
    });

    it('returns 404 when department not found', async () => {
      prisma.department.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.getDetails(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Department not found.' });
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.department.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getDetails(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // archive
  // ---------------------------------------------------------------------------
  describe('archive', () => {
    it('archives a department with no linked transactions', async () => {
      const dept = mockDepartment();
      prisma.department.findUnique.mockResolvedValue(dept);
      prisma.transaction.count.mockResolvedValue(0);
      prisma.department.update.mockResolvedValue({ ...dept, isActive: false });

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.archive(req, res, next);

      expect(prisma.department.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { isActive: false },
      });
      expect(res.json).toHaveBeenCalledWith({ message: 'Department archived.' });
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'ARCHIVE',
        'department',
        '1',
        dept,
        null,
        req,
      );
    });

    it('returns 404 when department not found', async () => {
      prisma.department.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.archive(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Department not found.' });
    });

    it('returns 400 when department has linked transactions', async () => {
      const dept = mockDepartment();
      prisma.department.findUnique.mockResolvedValue(dept);
      prisma.transaction.count.mockResolvedValue(3);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.archive(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.stringContaining('3 transactions in the system'),
        }),
      );
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.department.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.archive(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // restore
  // ---------------------------------------------------------------------------
  describe('restore', () => {
    it('restores an archived department', async () => {
      const dept = mockDepartment({ isActive: false });
      const restored = mockDepartment({ isActive: true });
      prisma.department.findUnique.mockResolvedValue(dept);
      prisma.department.update.mockResolvedValue(restored);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.restore(req, res, next);

      expect(prisma.department.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { isActive: true },
      });
      expect(res.json).toHaveBeenCalledWith({ message: 'Department restored.' });
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'RESTORE',
        'department',
        '1',
        dept,
        restored,
        req,
      );
    });

    it('returns 404 when department not found', async () => {
      prisma.department.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.restore(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Department not found.' });
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.department.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.restore(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });
});
