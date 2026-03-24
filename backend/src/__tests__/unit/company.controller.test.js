'use strict';

jest.mock('../../config/prisma');
jest.mock('../../utils/auditLog');

const prisma = require('../../config/prisma');
const auditLog = require('../../utils/auditLog');
const controller = require('../../controllers/company.controller');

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

const mockCompany = (overrides = {}) => ({
  id: 1,
  name: 'Lavie Holdings',
  code: 'LAVIE',
  description: 'Primary company',
  isActive: true,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
  _count: { departments: 2, employees: 10 },
  departments: [
    { id: 1, name: 'Engineering', code: 'ENG' },
    { id: 2, name: 'Operations', code: 'OPS' },
  ],
  ...overrides,
});

describe('company.controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
    prisma.transaction.groupBy.mockResolvedValue([]);
    prisma.material.findMany.mockResolvedValue([]);
  });

  describe('getAll', () => {
    it('returns paginated active companies', async () => {
      prisma.company.count.mockResolvedValue(1);
      prisma.company.findMany.mockResolvedValue([mockCompany()]);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getAll(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({
              id: 1,
              name: 'Lavie Holdings',
              code: 'LAVIE',
              department_count: 2,
              employee_count: 10,
            }),
          ]),
          pagination: expect.objectContaining({ total: 1, page: 1 }),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('returns archived companies when requested', async () => {
      prisma.company.count.mockResolvedValue(0);
      prisma.company.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext({}, {}, { show_archived: 'true' });
      await controller.getAll(req, res, next);

      expect(prisma.company.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ isActive: false }) }),
      );
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('getById', () => {
    it('returns company with departments', async () => {
      prisma.company.findUnique.mockResolvedValue(mockCompany());
      prisma.transaction.groupBy.mockResolvedValue([
        {
          materialId: 11,
          type: 'issue',
          _sum: { quantity: 15 },
          _count: { id: 2 },
          _max: { createdAt: new Date('2025-01-05') },
        },
        {
          materialId: 11,
          type: 'return',
          _sum: { quantity: 3 },
          _count: { id: 1 },
          _max: { createdAt: new Date('2025-01-06') },
        },
      ]);
      prisma.material.findMany.mockResolvedValue([
        { id: 11, name: 'Cable', sku: 'CBL-11', unit: 'pcs' },
      ]);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getById(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 1,
          name: 'Lavie Holdings',
          issued_total_quantity: 15,
          returned_total_quantity: 3,
          net_held_quantity: 12,
          issued_material_count: 1,
          departments: expect.arrayContaining([
            expect.objectContaining({ id: 1, name: 'Engineering' }),
          ]),
          issued_materials: expect.arrayContaining([
            expect.objectContaining({
              material_id: 11,
              material_name: 'Cable',
              issued_quantity: 15,
              returned_quantity: 3,
              net_quantity: 12,
            }),
          ]),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 404 when company not found', async () => {
      prisma.company.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.getById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Company not found.' });
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('creates company and uppercases code', async () => {
      const created = mockCompany();
      prisma.company.create.mockResolvedValue(created);

      const { req, res, next } = mockReqResNext({
        name: 'Lavie Holdings',
        code: 'lavie',
        description: 'Primary company',
      });
      await controller.create(req, res, next);

      expect(prisma.company.create).toHaveBeenCalledWith({
        data: { name: 'Lavie Holdings', code: 'LAVIE', description: 'Primary company' },
      });
      expect(res.status).toHaveBeenCalledWith(201);
      expect(auditLog).toHaveBeenCalledWith('user-1', 'CREATE', 'company', 1, null, created, req);
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('updates company fields', async () => {
      const existing = mockCompany();
      const updated = mockCompany({ name: 'Lavie Group' });
      prisma.company.findUnique.mockResolvedValue(existing);
      prisma.company.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext({ name: 'Lavie Group' }, { id: '1' });
      await controller.update(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Company updated.' }),
      );
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'UPDATE',
        'company',
        1,
        existing,
        updated,
        req,
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 404 for missing company', async () => {
      prisma.company.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({ name: 'X' }, { id: '999' });
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Company not found.' });
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('archive', () => {
    it('archives company', async () => {
      const existing = mockCompany();
      prisma.company.findUnique.mockResolvedValue(existing);
      prisma.company.update.mockResolvedValue(mockCompany({ isActive: false }));

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.archive(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ message: 'Company archived.' });
      expect(auditLog).toHaveBeenCalledWith('user-1', 'ARCHIVE', 'company', 1, existing, null, req);
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('restore', () => {
    it('restores company', async () => {
      const existing = mockCompany({ isActive: false });
      const restored = mockCompany({ isActive: true });
      prisma.company.findUnique.mockResolvedValue(existing);
      prisma.company.update.mockResolvedValue(restored);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.restore(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ message: 'Company restored.' });
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'RESTORE',
        'company',
        1,
        existing,
        restored,
        req,
      );
      expect(next).not.toHaveBeenCalled();
    });
  });
});
