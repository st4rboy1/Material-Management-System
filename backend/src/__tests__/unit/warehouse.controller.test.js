'use strict';

jest.mock('../../config/prisma');
jest.mock('../../utils/auditLog');

const prisma = require('../../config/prisma');
const auditLog = require('../../utils/auditLog');
const controller = require('../../controllers/warehouse.controller');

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

const mockWarehouse = (overrides = {}) => ({
  id: 1,
  name: 'Main Warehouse',
  code: 'WH-001',
  warehouseType: 'building',
  parentWarehouseId: null,
  parentWarehouse: null,
  subWarehouses: [],
  address: '100 Industrial Ave',
  city: 'Chicago',
  state: 'IL',
  country: 'USA',
  capacity: 10000,
  managerId: 'mgr-1',
  isActive: true,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
  manager: { firstName: 'Jane', lastName: 'Smith' },
  _count: { materials: 8 },
  ...overrides,
});

describe('warehouse.controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
    prisma.warehouse.findMany.mockResolvedValue([]);
    prisma.warehouse.findUnique.mockResolvedValue(null);
    prisma.warehouse.groupBy.mockResolvedValue([]);
    prisma.warehouse.count.mockResolvedValue(0);
    prisma.stock.groupBy.mockResolvedValue([]);
    prisma.stock.findMany.mockResolvedValue([]);
  });

  // ---------------------------------------------------------------------------
  // getAll
  // ---------------------------------------------------------------------------
  describe('getAll', () => {
    it('returns warehouses with stock totals', async () => {
      const wh = mockWarehouse();
      prisma.warehouse.findMany.mockResolvedValue([wh]);
      prisma.stock.groupBy.mockResolvedValue([
        { warehouseId: 1, _count: { id: 8 }, _sum: { quantity: 250 } },
      ]);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getAll(req, res, next);

      expect(res.json).toHaveBeenCalledWith([
        expect.objectContaining({
          id: 1,
          name: 'Main Warehouse',
          manager_name: 'Jane Smith',
          material_count: 8,
          total_stock: 250,
        }),
      ]);
      expect(next).not.toHaveBeenCalled();
    });

    it('returns archived warehouses when show_archived=true', async () => {
      prisma.warehouse.findMany.mockResolvedValue([]);
      prisma.stock.groupBy.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext({}, {}, { show_archived: 'true' });
      await controller.getAll(req, res, next);

      expect(prisma.warehouse.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ isActive: false }) }),
      );
    });

    it('applies search filter', async () => {
      prisma.warehouse.findMany.mockResolvedValue([]);
      prisma.stock.groupBy.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext({}, {}, { search: 'main' });
      await controller.getAll(req, res, next);

      expect(prisma.warehouse.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([{ name: { contains: 'main', mode: 'insensitive' } }]),
          }),
        }),
      );
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.warehouse.findMany.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getAll(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getById
  // ---------------------------------------------------------------------------
  describe('getById', () => {
    it('returns warehouse when found', async () => {
      prisma.warehouse.findUnique.mockResolvedValue(mockWarehouse());

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getById(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ id: 1, name: 'Main Warehouse', manager_name: 'Jane Smith' }),
      );
    });

    it('returns 404 when not found', async () => {
      prisma.warehouse.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.getById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Warehouse not found.' });
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.warehouse.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getById(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getMaterials
  // ---------------------------------------------------------------------------
  describe('getMaterials', () => {
    it('returns warehouse with its materials', async () => {
      const wh = mockWarehouse();
      const stock = {
        id: 100,
        materialId: 10,
        warehouseId: 1,
        quantity: 50,
        minimumStock: 10,
        maximumStock: 200,
        reorderPoint: 25,
        warehouseLocation: 'A1',
        material: {
          id: 10,
          name: 'Widget',
          sku: 'WDG-001',
          barcode: 'BAR-010',
          unit: 'pcs',
          unitPrice: 5.0,
          category: { name: 'Hardware' },
          supplier: { name: 'Acme' },
        },
        warehouse: {
          id: 1,
          name: 'Main Warehouse',
          code: 'WH-001',
        },
      };
      prisma.warehouse.findUnique.mockResolvedValue(wh);
      prisma.stock.findMany.mockResolvedValue([stock]);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getMaterials(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 1,
          name: 'Main Warehouse',
          materials: expect.arrayContaining([
            expect.objectContaining({ id: 100, name: 'Widget', warehouse_location: 'A1' }),
          ]),
          total_items: 1,
        }),
      );
    });

    it('returns 404 when warehouse not found', async () => {
      prisma.warehouse.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.getMaterials(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Warehouse not found.' });
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.warehouse.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getMaterials(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // create
  // ---------------------------------------------------------------------------
  describe('create', () => {
    it('creates a warehouse and returns 201', async () => {
      const created = mockWarehouse();
      prisma.warehouse.create.mockResolvedValue(created);

      const body = { name: 'Main Warehouse', code: 'WH-001', city: 'Chicago' };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Warehouse created.' }),
      );
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'CREATE',
        'warehouse',
        created.id,
        null,
        created,
        req,
      );
    });

    it('passes DB errors to next()', async () => {
      const err = new Error('Unique constraint failed');
      prisma.warehouse.create.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({ name: 'Dup' });
      await controller.create(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });

    it('inherits parent location fields for subwarehouse when not provided', async () => {
      prisma.warehouse.findUnique.mockResolvedValue(
        mockWarehouse({
          id: 9,
          address: '123 Parent Ave',
          city: 'Pasig',
          state: 'NCR',
          country: 'Philippines',
        }),
      );
      const created = mockWarehouse({
        id: 22,
        warehouseType: 'subwarehouse',
        parentWarehouseId: 9,
      });
      prisma.warehouse.create.mockResolvedValue(created);

      const body = {
        name: 'Room 1025',
        code: 'RM-1025',
        parent_warehouse_id: 9,
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(prisma.warehouse.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            warehouseType: 'subwarehouse',
            address: '123 Parent Ave',
            city: 'Pasig',
            state: 'NCR',
            country: 'Philippines',
          }),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 400 when parent is not a building', async () => {
      prisma.warehouse.findUnique.mockResolvedValue(
        mockWarehouse({ id: 9, warehouseType: 'subwarehouse' }),
      );

      const body = {
        name: 'Room 1026',
        code: 'RM-1026',
        parent_warehouse_id: 9,
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Parent must be a building (not a sub-room).',
      });
      expect(next).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // update
  // ---------------------------------------------------------------------------
  describe('update', () => {
    it('updates and returns the warehouse', async () => {
      const existing = mockWarehouse();
      const updated = mockWarehouse({ name: 'Updated Warehouse' });
      prisma.warehouse.findUnique.mockResolvedValue(existing);
      prisma.warehouse.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext({ name: 'Updated Warehouse' }, { id: '1' });
      await controller.update(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Warehouse updated.' }),
      );
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'UPDATE',
        'warehouse',
        '1',
        existing,
        updated,
        req,
      );
    });

    it('returns 404 when warehouse not found', async () => {
      prisma.warehouse.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({ name: 'X' }, { id: '999' });
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Warehouse not found.' });
    });

    it('returns 400 when no fields provided', async () => {
      prisma.warehouse.findUnique.mockResolvedValue(mockWarehouse());

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'No fields to update.' });
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.warehouse.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({ name: 'X' }, { id: '1' });
      await controller.update(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });

    it('returns 400 when selected parent is a descendant', async () => {
      prisma.warehouse.findUnique
        .mockResolvedValueOnce(mockWarehouse({ id: 1, parentWarehouseId: null }))
        .mockResolvedValueOnce(mockWarehouse({ id: 3, parentWarehouseId: 2 }));
      prisma.warehouse.findMany
        .mockResolvedValueOnce([{ id: 2 }])
        .mockResolvedValueOnce([{ id: 3 }])
        .mockResolvedValueOnce([]);

      const { req, res, next } = mockReqResNext({ parent_warehouse_id: 3 }, { id: '1' });
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Parent warehouse cannot be a descendant.' });
      expect(next).not.toHaveBeenCalled();
    });

    it('infers subwarehouse and syncs location when parent is selected', async () => {
      const existing = mockWarehouse({
        id: 1,
        warehouseType: 'building',
        parentWarehouseId: null,
      });
      const parent = mockWarehouse({
        id: 9,
        address: '321 Parent Street',
        city: 'Taguig',
        state: 'NCR',
        country: 'Philippines',
      });
      const updated = mockWarehouse({
        id: 1,
        warehouseType: 'subwarehouse',
        parentWarehouseId: 9,
        address: '321 Parent Street',
        city: 'Taguig',
        state: 'NCR',
        country: 'Philippines',
      });

      prisma.warehouse.findUnique.mockResolvedValueOnce(existing).mockResolvedValueOnce(parent);
      prisma.warehouse.findMany.mockResolvedValue([]);
      prisma.warehouse.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext({ parent_warehouse_id: 9 }, { id: '1' });
      await controller.update(req, res, next);

      expect(prisma.warehouse.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          data: expect.objectContaining({
            parentWarehouseId: 9,
            warehouseType: 'subwarehouse',
            address: '321 Parent Street',
            city: 'Taguig',
            state: 'NCR',
            country: 'Philippines',
          }),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 400 when selected parent is a sub-room', async () => {
      prisma.warehouse.findUnique
        .mockResolvedValueOnce(mockWarehouse({ id: 1, parentWarehouseId: null }))
        .mockResolvedValueOnce(mockWarehouse({ id: 9, warehouseType: 'subwarehouse' }));

      const { req, res, next } = mockReqResNext({ parent_warehouse_id: 9 }, { id: '1' });
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Parent must be a building (not a sub-room).',
      });
      expect(next).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // archive
  // ---------------------------------------------------------------------------
  describe('archive', () => {
    it('archives a warehouse with no active materials', async () => {
      prisma.material.count.mockResolvedValue(0);
      prisma.warehouse.updateMany.mockResolvedValue({ count: 1 });

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.archive(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ message: 'Warehouse archived.' });
      expect(auditLog).toHaveBeenCalledWith('user-1', 'ARCHIVE', 'warehouse', '1', null, null, req);
    });

    it('returns 400 when warehouse has active materials', async () => {
      prisma.stock.count.mockResolvedValue(5);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.archive(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error:
          'This warehouse has 5 active material locations. Please move or archive them before archiving the warehouse.',
      });
    });

    it('returns 404 when warehouse not found', async () => {
      prisma.stock.count.mockResolvedValue(0);
      prisma.warehouse.updateMany.mockResolvedValue({ count: 0 });

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.archive(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Warehouse not found.' });
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.stock.count.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.archive(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // restore
  // ---------------------------------------------------------------------------
  describe('restore', () => {
    it('restores an archived warehouse', async () => {
      const existing = mockWarehouse({ isActive: false });
      const updated = mockWarehouse({ isActive: true });
      prisma.warehouse.findUnique.mockResolvedValue(existing);
      prisma.warehouse.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.restore(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ message: 'Warehouse restored.' });
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'RESTORE',
        'warehouse',
        '1',
        existing,
        updated,
        req,
      );
    });

    it('returns 404 when warehouse not found', async () => {
      prisma.warehouse.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.restore(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Warehouse not found.' });
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.warehouse.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.restore(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });
});
