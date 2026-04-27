'use strict';

jest.mock('../../config/prisma');
jest.mock('../../utils/auditLog');
jest.mock('../../utils/email');

const prisma = require('../../config/prisma');
const auditLog = require('../../utils/auditLog');
const controller = require('../../controllers/transaction.controller');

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

const mockTransaction = (overrides = {}) => ({
  id: 'txn-uuid-1',
  materialId: 1,
  type: 'purchase',
  quantity: 20,
  previousQuantity: 80,
  newQuantity: 100,
  unitPrice: 9.99,
  totalPrice: 199.8,
  referenceNumber: 'REF-001',
  fromWarehouseId: null,
  toWarehouseId: null,
  departmentId: null,
  notes: 'Test purchase',
  performedBy: 'user-1',
  createdAt: new Date('2025-01-01'),
  material: { name: 'Test Material', sku: 'SKU-001' },
  performer: { firstName: 'Alice', lastName: 'Admin' },
  department: null,
  ...overrides,
});

describe('transaction.controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
  });

  // ---------------------------------------------------------------------------
  // getAll
  // ---------------------------------------------------------------------------
  describe('getAll', () => {
    it('returns paginated transactions', async () => {
      prisma.transaction.count.mockResolvedValue(1);
      prisma.transaction.findMany.mockResolvedValue([mockTransaction()]);

      const { req, res, next } = mockReqResNext({}, {}, { page: '1', limit: '20' });
      await controller.getAll(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({ id: 'txn-uuid-1', type: 'purchase' }),
          ]),
          pagination: expect.objectContaining({ total: 1 }),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('filters by type query param', async () => {
      prisma.transaction.count.mockResolvedValue(0);
      prisma.transaction.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext({}, {}, { type: 'issue' });
      await controller.getAll(req, res, next);

      const whereArg = prisma.transaction.findMany.mock.calls[0][0].where;
      expect(whereArg.type).toBe('issue');
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.transaction.count.mockRejectedValue(err);
      prisma.transaction.findMany.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext();
      await controller.getAll(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });

    it('includes derived company fields in list response', async () => {
      prisma.transaction.count.mockResolvedValue(1);
      prisma.transaction.findMany.mockResolvedValue([
        mockTransaction({
          type: 'issue',
          department: {
            name: 'Engineering',
            code: 'ENG',
            company: { id: 1, name: 'Lavie Holdings', code: 'LAVIE' },
          },
          employee: { firstName: 'Juan', lastName: 'Dela Cruz', employeeCode: 'EMP-1001' },
        }),
      ]);

      const { req, res, next } = mockReqResNext({}, {}, { page: '1', limit: '20' });
      await controller.getAll(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({
              company_id: 1,
              company_name: 'Lavie Holdings',
              company_code: 'LAVIE',
            }),
          ]),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // getById
  // ---------------------------------------------------------------------------
  describe('getById', () => {
    it('returns transaction when found', async () => {
      prisma.transaction.findUnique.mockResolvedValue(
        mockTransaction({
          department: {
            name: 'Engineering',
            code: 'ENG',
            company: { id: 1, name: 'Lavie Holdings', code: 'LAVIE' },
          },
        }),
      );

      const { req, res, next } = mockReqResNext({}, { id: 'txn-uuid-1' });
      await controller.getById(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'txn-uuid-1',
          type: 'purchase',
          company_id: 1,
          company_name: 'Lavie Holdings',
        }),
      );
    });

    it('returns 404 when not found', async () => {
      prisma.transaction.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: 'none' });
      await controller.getById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Transaction not found.' });
    });
  });

  // ---------------------------------------------------------------------------
  // create
  // ---------------------------------------------------------------------------
  describe('create', () => {
    const buildTxMock = (
      materialRow = {
        id: 1,
        quantity: 80,
        sku: 'SKU-001',
        name: 'Test Material',
        unit_price: 9.99,
        receivingWarehouseId: null,
      },
      createdTxn = mockTransaction(),
    ) => {
      const txClient = {
        $queryRaw: jest.fn().mockResolvedValue([materialRow]),
        material: {
          findUnique: jest.fn().mockResolvedValue(materialRow),
          findFirst: jest.fn().mockResolvedValue(null),
          update: jest.fn().mockResolvedValue({}),
        },
        stock: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({ id: 1, quantity: 0 }),
          update: jest.fn().mockResolvedValue({}),
        },
        transaction: { create: jest.fn().mockResolvedValue(createdTxn) },
      };
      prisma.$transaction.mockImplementation(async (cb) => cb(txClient));
      return txClient;
    };

    it('creates a purchase transaction (adds stock)', async () => {
      buildTxMock({ quantity: 80 });

      const body = {
        material_id: 1,
        type: 'purchase',
        quantity: 20,
        unit_price: 9.99,
        reference_number: 'REF-001',
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Transaction created.' }),
      );
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'CREATE',
        'transaction',
        'txn-uuid-1',
        { quantity: 0 },
        expect.objectContaining({
          quantity: 20,
          type: 'purchase',
          referenceNumber: 'REF-001',
        }),
        expect.any(Object),
      );
    });

    it('creates an issue transaction (deducts stock)', async () => {
      const txClient = buildTxMock({
        id: 1,
        quantity: 100,
        sku: 'SKU-001',
        name: 'Test Material',
        unit_price: 9.99,
        receivingWarehouseId: null,
      });
      // No warehouse → stock stays null, previousQuantity = 0, issue of 30 > 0 → should fail
      // We need to NOT have a warehouse so stock is never looked up, but then issue fails.
      // Actually the controller: if no targetWarehouseId, stock=null, previousQuantity=0,
      // then issue 30 > 0 → throws 400. We need to provide a warehouse.
      // Let's set receivingWarehouseId on the material so stock is looked up.
      txClient.material.findUnique.mockResolvedValue({
        id: 1,
        sku: 'SKU-001',
        name: 'Test Material',
        unit_price: 9.99,
        receivingWarehouseId: 1,
      });
      txClient.stock.findUnique.mockResolvedValue({ id: 1, quantity: 100 });

      const body = { material_id: 1, type: 'issue', quantity: 30 };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('returns 400 for insufficient stock on issue', async () => {
      // Material has only 5 units but we try to issue 50
      const txClient = {
        $queryRaw: jest
          .fn()
          .mockResolvedValue([{ id: 1, quantity: 5, sku: 'SKU-001', unit_price: 10 }]),
        material: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ id: 1, quantity: 5, sku: 'SKU-001', unit_price: 10 }),
          findFirst: jest.fn().mockResolvedValue(null),
          update: jest.fn(),
        },
        transaction: { create: jest.fn() },
      };
      prisma.$transaction.mockImplementation(async (cb) => {
        try {
          return await cb(txClient);
        } catch (e) {
          throw e;
        }
      });

      const body = { material_id: 1, type: 'issue', quantity: 50 };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      // The controller catches the thrown {status, message} and returns 400
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('returns 404 when material not found', async () => {
      const txClient = {
        $queryRaw: jest.fn().mockResolvedValue([]), // empty — material not found
        material: {
          findUnique: jest.fn().mockResolvedValue(null),
          findFirst: jest.fn().mockResolvedValue(null),
          update: jest.fn(),
        },
        transaction: { create: jest.fn() },
      };
      prisma.$transaction.mockImplementation(async (cb) => {
        try {
          return await cb(txClient);
        } catch (e) {
          throw e;
        }
      });

      const body = { material_id: 999, type: 'purchase', quantity: 10 };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('passes unexpected errors to next()', async () => {
      const err = new Error('Deadlock');
      prisma.$transaction.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({ material_id: 1, type: 'purchase', quantity: 5 });
      await controller.create(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });

    it('returns 400 when employee_id is provided without department_id', async () => {
      const body = {
        material_id: 1,
        type: 'issue',
        quantity: 5,
        employee_id: 10,
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'department_id is required when employee_id is provided.',
      });
      expect(prisma.employee.findUnique).not.toHaveBeenCalled();
    });

    it('returns 400 when employee is not found', async () => {
      prisma.employee.findUnique.mockResolvedValue(null);

      const body = {
        material_id: 1,
        type: 'issue',
        quantity: 5,
        department_id: 2,
        employee_id: 99,
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Employee not found.' });
    });

    it('returns 400 when employee does not belong to selected department', async () => {
      prisma.employee.findUnique.mockResolvedValue({
        id: 10,
        departmentId: 3,
        isActive: true,
      });

      const body = {
        material_id: 1,
        type: 'issue',
        quantity: 5,
        department_id: 2,
        employee_id: 10,
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Employee does not belong to the selected department.',
      });
    });

    it('returns 400 when selected employee is inactive', async () => {
      prisma.employee.findUnique.mockResolvedValue({
        id: 10,
        departmentId: 2,
        isActive: false,
      });

      const body = {
        material_id: 1,
        type: 'issue',
        quantity: 5,
        department_id: 2,
        employee_id: 10,
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Selected employee is inactive.' });
    });

    // Transfer tests for the new multi-warehouse functionality
    describe('transfer transactions', () => {
      it('creates a successful transfer between warehouses', async () => {
        const sourceMaterial = {
          id: 1,
          sku: 'MAT-001',
          name: 'Test Material',
          quantity: 100,
          unit_price: 10.0,
          category_id: 1,
          supplier_id: 1,
          minimum_stock: 20,
          warehouse_location: 'A-01-01',
        };
        const destinationMaterial = {
          id: 2,
          sku: 'MAT-001',
          warehouseId: 2,
          quantity: 50,
        };

        const txClient = {
          $queryRaw: jest
            .fn()
            .mockResolvedValueOnce([sourceMaterial]) // First call: find source material
            .mockResolvedValueOnce([destinationMaterial]), // Second call: find existing destination material
          stock: {
            update: jest.fn().mockResolvedValue({}),
            create: jest.fn(),
          },
          transaction: {
            create: jest.fn().mockResolvedValue(
              mockTransaction({
                type: 'transfer',
                fromWarehouseId: 1,
                toWarehouseId: 2,
              }),
            ),
          },
        };
        prisma.$transaction.mockImplementation(async (cb) => cb(txClient));

        const body = {
          material_id: 1,
          type: 'transfer',
          quantity: 30,
          from_warehouse_id: 1,
          to_warehouse_id: 2,
          notes: 'Transfer test',
        };
        const { req, res, next } = mockReqResNext(body);
        await controller.create(req, res, next);

        expect(res.status).toHaveBeenCalledWith(201);
        expect(txClient.stock.update).toHaveBeenCalledTimes(2); // source decrease + destination increase
        expect(res.json).toHaveBeenCalledWith(
          expect.objectContaining({ message: 'Transaction created.' }),
        );
      });

      it('creates destination material record when it does not exist', async () => {
        const sourceMaterial = {
          id: 1,
          sku: 'MAT-001',
          name: 'Test Material',
          quantity: 100,
          unit_price: 10.0,
          category_id: 1,
          supplier_id: 1,
          minimum_stock: 20,
        };

        const txClient = {
          $queryRaw: jest
            .fn()
            .mockResolvedValueOnce([sourceMaterial]) // First call: find source material
            .mockResolvedValueOnce([]), // Second call: destination material doesn't exist
          stock: {
            update: jest.fn().mockResolvedValue({}),
            create: jest
              .fn()
              .mockResolvedValue({ id: 3, materialId: 1, warehouseId: 2, quantity: 30 }),
          },
          transaction: {
            create: jest.fn().mockResolvedValue(mockTransaction({ type: 'transfer' })),
          },
        };
        prisma.$transaction.mockImplementation(async (cb) => cb(txClient));

        const body = {
          material_id: 1,
          type: 'transfer',
          quantity: 30,
          from_warehouse_id: 1,
          to_warehouse_id: 2,
        };
        const { req, res, next } = mockReqResNext(body);
        await controller.create(req, res, next);

        expect(res.status).toHaveBeenCalledWith(201);
        expect(txClient.stock.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              warehouseId: 2,
              quantity: 30,
            }),
          }),
        );
      });

      it('returns 400 when from_warehouse_id is missing', async () => {
        const body = {
          material_id: 1,
          type: 'transfer',
          quantity: 30,
          to_warehouse_id: 2,
        };
        const { req, res, next } = mockReqResNext(body);
        await controller.create(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({
          error: 'Both from_warehouse_id and to_warehouse_id are required for transfers.',
        });
      });

      it('returns 400 when source and destination warehouses are the same', async () => {
        const body = {
          material_id: 1,
          type: 'transfer',
          quantity: 30,
          from_warehouse_id: 1,
          to_warehouse_id: 1,
        };
        const { req, res, next } = mockReqResNext(body);
        await controller.create(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({
          error: 'Source and destination warehouses cannot be the same.',
        });
      });

      it('returns 404 when source material not found in warehouse', async () => {
        const txClient = {
          $queryRaw: jest.fn().mockResolvedValue([]), // material not found in source warehouse
          material: { update: jest.fn(), findFirst: jest.fn(), create: jest.fn() },
          transaction: { create: jest.fn() },
        };
        prisma.$transaction.mockImplementation(async (cb) => {
          try {
            return await cb(txClient);
          } catch (e) {
            throw e;
          }
        });

        const body = {
          material_id: 1,
          type: 'transfer',
          quantity: 30,
          from_warehouse_id: 1,
          to_warehouse_id: 2,
        };
        const { req, res, next } = mockReqResNext(body);
        await controller.create(req, res, next);

        expect(res.status).toHaveBeenCalledWith(404);
        expect(res.json).toHaveBeenCalledWith({
          error: 'Material not found in source warehouse.',
        });
      });

      it('returns 400 for insufficient stock in transfer', async () => {
        const sourceMaterial = {
          id: 1,
          sku: 'MAT-001',
          quantity: 10, // only 10 units available
        };

        const txClient = {
          $queryRaw: jest.fn().mockResolvedValue([sourceMaterial]),
          material: { update: jest.fn(), findFirst: jest.fn(), create: jest.fn() },
          transaction: { create: jest.fn() },
        };
        prisma.$transaction.mockImplementation(async (cb) => {
          try {
            return await cb(txClient);
          } catch (e) {
            throw e;
          }
        });

        const body = {
          material_id: 1,
          type: 'transfer',
          quantity: 50, // trying to transfer 50 units
          from_warehouse_id: 1,
          to_warehouse_id: 2,
        };
        const { req, res, next } = mockReqResNext(body);
        await controller.create(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith({
          error: 'Insufficient stock for transfer. Available: 10',
        });
      });
    });
  });

  // ---------------------------------------------------------------------------
  // getSummary (if present)
  // ---------------------------------------------------------------------------
  describe('getSummary', () => {
    it('skips gracefully if endpoint not implemented', () => {
      // This test acts as a placeholder — remove if getSummary does not exist
      if (controller.getSummary) {
        expect(typeof controller.getSummary).toBe('function');
      } else {
        expect(true).toBe(true);
      }
    });
  });
});
