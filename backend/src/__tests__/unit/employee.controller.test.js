'use strict';

jest.mock('../../config/prisma');
jest.mock('../../utils/auditLog');

const prisma = require('../../config/prisma');
const auditLog = require('../../utils/auditLog');
const controller = require('../../controllers/employee.controller');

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

const mockEmployee = (overrides = {}) => ({
  id: 1,
  employeeCode: 'EMP-1001',
  firstName: 'Juan',
  lastName: 'Dela Cruz',
  email: 'juan@example.com',
  phone: '09171234567',
  companyId: 1,
  company: { id: 1, name: 'Lavie Holdings', code: 'LAVIE' },
  departmentId: 10,
  department: { id: 10, name: 'Engineering', code: 'ENG' },
  notes: 'Assigned to tools',
  isActive: true,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
  ...overrides,
});

describe('employee.controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
  });

  describe('getAll', () => {
    it('returns paginated employees', async () => {
      prisma.employee.count.mockResolvedValue(1);
      prisma.employee.findMany.mockResolvedValue([mockEmployee()]);

      const { req, res, next } = mockReqResNext({}, {}, { page: '1', limit: '20' });
      await controller.getAll(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({ employee_code: 'EMP-1001', department_name: 'Engineering' }),
          ]),
          pagination: expect.objectContaining({ total: 1, page: 1, limit: 20 }),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('getIssuedMaterials', () => {
    it('returns issued material summary and recent transactions', async () => {
      prisma.employee.findUnique.mockResolvedValue(mockEmployee());
      prisma.transaction.groupBy.mockResolvedValue([
        {
          materialId: 10,
          type: 'issue',
          _sum: { quantity: 12 },
          _count: { id: 2 },
          _max: { createdAt: new Date('2025-01-10') },
        },
      ]);
      prisma.material.findMany.mockResolvedValue([
        { id: 10, name: 'Gloves', sku: 'GLV-01', unit: 'pcs' },
      ]);
      prisma.transaction.findMany.mockResolvedValue([
        {
          id: 'txn-1',
          type: 'issue',
          quantity: 5,
          createdAt: new Date('2025-01-10'),
          notes: null,
          material: { name: 'Gloves', sku: 'GLV-01', unit: 'pcs' },
          department: { id: 10, name: 'Engineering', code: 'ENG' },
          performer: { firstName: 'Alice', lastName: 'Admin' },
        },
      ]);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getIssuedMaterials(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          employee: expect.objectContaining({ employee_code: 'EMP-1001' }),
          issued_material_count: 1,
          net_held_quantity: 12,
          issued_materials: expect.arrayContaining([
            expect.objectContaining({ material_sku: 'GLV-01', issued_quantity: 12 }),
          ]),
          recent_transactions: expect.arrayContaining([
            expect.objectContaining({ id: 'txn-1', type: 'issue' }),
          ]),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 404 when employee is not found', async () => {
      prisma.employee.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.getIssuedMaterials(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Employee not found.' });
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('creates employee when department belongs to company', async () => {
      prisma.department.findUnique.mockResolvedValue({ id: 10, companyId: 1 });
      prisma.employee.create.mockResolvedValue(mockEmployee());

      const { req, res, next } = mockReqResNext({
        employee_code: 'EMP-1001',
        first_name: 'Juan',
        last_name: 'Dela Cruz',
        company_id: 1,
        department_id: 10,
      });

      await controller.create(req, res, next);

      expect(prisma.employee.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            employeeCode: 'EMP-1001',
            companyId: 1,
            departmentId: 10,
          }),
        }),
      );
      expect(res.status).toHaveBeenCalledWith(201);
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 400 when department and company mismatch', async () => {
      prisma.department.findUnique.mockResolvedValue({ id: 10, companyId: 2 });

      const { req, res, next } = mockReqResNext({
        employee_code: 'EMP-1002',
        first_name: 'Ana',
        last_name: 'Reyes',
        company_id: 1,
        department_id: 10,
      });

      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Department does not belong to selected company.',
      });
      expect(prisma.employee.create).not.toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('updates employee fields', async () => {
      const existing = mockEmployee();
      const updated = mockEmployee({ firstName: 'Juanito' });

      prisma.employee.findUnique.mockResolvedValue(existing);
      prisma.department.findUnique.mockResolvedValue({ id: 10, companyId: 1 });
      prisma.employee.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext(
        {
          first_name: 'Juanito',
          company_id: 1,
          department_id: 10,
        },
        { id: '1' },
      );

      await controller.update(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Employee updated.' }),
      );
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('archive/restore', () => {
    it('archives employee', async () => {
      const existing = mockEmployee();
      prisma.employee.findUnique.mockResolvedValue(existing);
      prisma.employee.update.mockResolvedValue(mockEmployee({ isActive: false }));

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.archive(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ message: 'Employee archived.' });
      expect(next).not.toHaveBeenCalled();
    });

    it('restores employee', async () => {
      const existing = mockEmployee({ isActive: false });
      prisma.employee.findUnique.mockResolvedValue(existing);
      prisma.employee.update.mockResolvedValue(mockEmployee({ isActive: true }));

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.restore(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ message: 'Employee restored.' });
      expect(next).not.toHaveBeenCalled();
    });
  });
});
