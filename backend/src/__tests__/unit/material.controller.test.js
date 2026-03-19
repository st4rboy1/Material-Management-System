'use strict';

jest.mock('../../config/prisma');
jest.mock('../../utils/auditLog');
jest.mock('../../utils/email');

const prisma = require('../../config/prisma');
const auditLog = require('../../utils/auditLog');
const { sendLowStockAlert } = require('../../utils/email');
const controller = require('../../controllers/material.controller');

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

const mockMaterial = (overrides = {}) => ({
  id: 1,
  name: 'Test Material',
  description: 'A test material',
  sku: 'SKU-001',
  barcode: 'BAR-001',
  categoryId: 1,
  supplierId: 1,
  warehouseId: 1,
  quantity: 100,
  unit: 'pcs',
  unitPrice: 9.99,
  minimumStock: 10,
  maximumStock: 500,
  reorderPoint: 20,
  warehouseLocation: 'A1',
  imageUrl: null,
  isActive: true,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
  category: { name: 'Electronics' },
  supplier: { name: 'Acme Corp' },
  warehouse: { name: 'Main Warehouse' },
  ...overrides,
});

describe('material.controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
    sendLowStockAlert.mockResolvedValue(undefined);
    prisma.warehouse.findUnique.mockResolvedValue({
      id: 2,
      name: 'Room 101',
      code: 'JPZ-RM101',
      isActive: true,
      warehouseType: 'subwarehouse',
      parentWarehouseId: 1,
    });
  });

  // ---------------------------------------------------------------------------
  // getAll
  // ---------------------------------------------------------------------------
  describe('getAll', () => {
    it('returns paginated materials', async () => {
      const mat = mockMaterial();
      prisma.material.findMany.mockResolvedValue([mat]);
      prisma.material.count.mockResolvedValue(1);

      const { req, res, next } = mockReqResNext({}, {}, { page: '1', limit: '20' });
      await controller.getAll(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({ id: 1, name: 'Test Material', sku: 'SKU-001' }),
          ]),
          pagination: expect.objectContaining({ total: 1, page: 1 }),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.material.findMany.mockRejectedValue(err);
      prisma.material.count.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getAll(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getById
  // ---------------------------------------------------------------------------
  describe('getById', () => {
    it('returns material when found', async () => {
      prisma.material.findUnique.mockResolvedValue(mockMaterial());

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getById(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ id: 1, name: 'Test Material' }),
      );
    });

    it('returns 404 when not found', async () => {
      prisma.material.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.getById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Material not found.' });
    });
  });

  // ---------------------------------------------------------------------------
  // create
  // ---------------------------------------------------------------------------
  describe('create', () => {
    it('creates a material and returns 201', async () => {
      const created = mockMaterial();
      prisma.material.create.mockResolvedValue(created);

      const body = {
        name: 'Test Material',
        sku: 'SKU-001',
        category_id: 1,
        warehouse_id: 2,
        quantity: 100,
        unit: 'pcs',
        unit_price: 9.99,
        minimum_stock: 10,
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Material created.' }),
      );
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'CREATE',
        'material',
        created.id,
        null,
        created,
        req,
      );
    });

    it('creates a material with purchase_unit and conversion_factor', async () => {
      const created = mockMaterial({ purchaseUnit: 'box', conversionFactor: 50 });
      prisma.material.create.mockResolvedValue(created);

      const body = {
        name: 'Test Material',
        sku: 'SKU-001',
        warehouse_id: 2,
        unit: 'pcs',
        purchase_unit: 'box',
        conversion_factor: '50',
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(prisma.material.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            purchaseUnit: 'box',
            conversionFactor: 50,
          }),
        }),
      );
      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('passes DB errors to next()', async () => {
      const err = new Error('Unique constraint failed');
      prisma.material.create.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({ name: 'X', sku: 'SKU-DUP', warehouse_id: 2 });
      await controller.create(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });

    it('returns 400 when warehouse is a building (room-only rule)', async () => {
      prisma.warehouse.findUnique.mockResolvedValue({
        id: 1,
        name: 'J Plaza Building',
        code: 'JPZ',
        isActive: true,
        warehouseType: 'building',
        parentWarehouseId: null,
      });

      const body = {
        name: 'Test Material',
        sku: 'SKU-001',
        unit: 'pcs',
        warehouse_id: 1,
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error:
            'Materials must be assigned to a sub-warehouse (room). Select a room under the building.',
        }),
      );
      expect(prisma.material.create).not.toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // update
  // ---------------------------------------------------------------------------
  describe('update', () => {
    it('updates and returns the material', async () => {
      const existing = mockMaterial();
      const updated = mockMaterial({ name: 'Updated Material' });
      prisma.material.findUnique.mockResolvedValue(existing);
      prisma.material.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext({ name: 'Updated Material' }, { id: '1' });
      await controller.update(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Material updated.' }),
      );
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'UPDATE',
        'material',
        '1',
        existing,
        updated,
        req,
      );
    });

    it('returns 404 when material not found', async () => {
      prisma.material.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({ name: 'X' }, { id: '999' });
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Material not found.' });
    });

    it('returns 400 when no fields provided', async () => {
      prisma.material.findUnique.mockResolvedValue(mockMaterial());

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'No fields to update.' });
    });

    it('triggers low-stock alert when quantity falls to minimum', async () => {
      const existing = mockMaterial({ quantity: 100 });
      const updated = mockMaterial({ quantity: 10, minimumStock: 10 }); // quantity == minimumStock
      prisma.material.findUnique.mockResolvedValue(existing);
      prisma.material.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext({ quantity: '10' }, { id: '1' });
      await controller.update(req, res, next);

      expect(sendLowStockAlert).toHaveBeenCalled();
    });

    it('updates purchase_unit and conversion_factor', async () => {
      const existing = mockMaterial();
      const updated = mockMaterial({ purchaseUnit: 'case', conversionFactor: 24 });
      prisma.material.findUnique.mockResolvedValue(existing);
      prisma.material.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext(
        { purchase_unit: 'case', conversion_factor: '24' },
        { id: '1' },
      );
      await controller.update(req, res, next);

      expect(prisma.material.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ purchaseUnit: 'case', conversionFactor: 24 }),
        }),
      );
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Material updated.' }),
      );
    });

    it('returns 400 when update tries to move material into building warehouse', async () => {
      const existing = mockMaterial();
      prisma.material.findUnique.mockResolvedValue(existing);
      prisma.warehouse.findUnique.mockResolvedValue({
        id: 1,
        name: 'J Plaza Building',
        code: 'JPZ',
        isActive: true,
        warehouseType: 'building',
        parentWarehouseId: null,
      });

      const { req, res, next } = mockReqResNext({ warehouse_id: 1 }, { id: '1' });
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error:
            'Materials must be assigned to a sub-warehouse (room). Select a room under the building.',
        }),
      );
      expect(prisma.material.update).not.toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // delete (soft-delete)
  // ---------------------------------------------------------------------------
  describe('archive', () => {
    it('soft-archives a material', async () => {
      prisma.material.update.mockResolvedValue({ id: 1, isActive: false });

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.archive(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ message: 'Material archived.' });
      expect(auditLog).toHaveBeenCalledWith('user-1', 'ARCHIVE', 'material', '1', null, null, req);
    });

    it('returns 404 when not found', async () => {
      prisma.material.update.mockRejectedValue({ code: 'P2025' });

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.archive(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Material not found.' });
    });
  });

  // ---------------------------------------------------------------------------
  // getLowStock
  // ---------------------------------------------------------------------------
  describe('getLowStock', () => {
    it('returns only low-stock materials', async () => {
      const lowMat = mockMaterial({ quantity: 5, minimumStock: 10 });
      const okMat = mockMaterial({ id: 2, quantity: 50, minimumStock: 10 });
      prisma.material.findMany.mockResolvedValue([lowMat, okMat]);

      const { req, res, next } = mockReqResNext();
      await controller.getLowStock(req, res, next);

      const payload = res.json.mock.calls[0][0];
      expect(payload).toHaveLength(1);
      expect(payload[0].id).toBe(1);
    });
  });
});
