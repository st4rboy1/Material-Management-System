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
  unit: 'pcs',
  unitPrice: 9.99,
  imageUrl: null,
  purchaseUnit: null,
  conversionFactor: null,
  isActive: true,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
  category: { id: 1, name: 'Electronics' },
  supplier: { id: 1, name: 'Acme Corp' },
  ...overrides,
});

const mockStock = (overrides = {}) => ({
  id: 1,
  materialId: 1,
  warehouseId: 1,
  quantity: 100,
  minimumStock: 10,
  maximumStock: 500,
  reorderPoint: 20,
  warehouseLocation: 'A1',
  isActive: true,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
  material: mockMaterial(),
  warehouse: {
    id: 1,
    name: 'Main Warehouse',
    code: 'MAIN',
  },
  ...overrides,
});

describe('material.controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
    sendLowStockAlert.mockResolvedValue(undefined);
  });

  // ---------------------------------------------------------------------------
  // getAll
  // ---------------------------------------------------------------------------
  describe('getAll', () => {
    it('returns paginated materials (one row per stock record)', async () => {
      const stock = mockStock();
      const material = mockMaterial({
        stock: [stock],
      });
      prisma.material.findMany.mockResolvedValue([material]);

      const { req, res, next } = mockReqResNext({}, {}, { page: '1', limit: '20' });
      await controller.getAll(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({
              id: 1,
              name: 'Test Material',
              sku: 'SKU-001',
              quantity: 100,
              warehouse_name: 'Main Warehouse',
            }),
          ]),
          pagination: expect.objectContaining({ total: 1, page: 1 }),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('returns material without warehouse assignment (null warehouse fields)', async () => {
      const material = mockMaterial({
        id: 2,
        name: 'No Warehouse Material',
        stock: [],
      });
      prisma.material.findMany.mockResolvedValue([material]);

      const { req, res, next } = mockReqResNext({}, {}, { page: '1', limit: '20' });
      await controller.getAll(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({
              id: 2,
              name: 'No Warehouse Material',
              warehouse_id: null,
              warehouse_name: null,
              quantity: null,
              is_low_stock: false,
            }),
          ]),
          pagination: expect.objectContaining({ total: 1, page: 1 }),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('filters low-stock materials when low_stock=true', async () => {
      const lowStock = mockStock({ quantity: 5, minimumStock: 10 });
      const okStock = mockStock({ id: 2, warehouseId: 2, quantity: 100, minimumStock: 10 });
      const material1 = mockMaterial({ stock: [lowStock] });
      const material2 = mockMaterial({ id: 2, stock: [okStock] });
      prisma.material.findMany.mockResolvedValue([material1, material2]);

      const { req, res, next } = mockReqResNext(
        {},
        {},
        { page: '1', limit: '20', low_stock: 'true' },
      );
      await controller.getAll(req, res, next);

      const payload = res.json.mock.calls[0][0];
      expect(payload.data).toHaveLength(1);
      expect(payload.data[0].quantity).toBe(5);
      expect(payload.pagination.total).toBe(1);
    });

    it('filters by category_id', async () => {
      const material = mockMaterial({ categoryId: 5, stock: [] });
      prisma.material.findMany.mockResolvedValue([material]);

      const { req, res, next } = mockReqResNext(
        {},
        {},
        { category_id: '5', page: '1', limit: '20' },
      );
      await controller.getAll(req, res, next);

      expect(prisma.material.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ categoryId: 5 }),
        }),
      );
    });

    it('filters by supplier_id', async () => {
      const material = mockMaterial({ supplierId: 3, stock: [] });
      prisma.material.findMany.mockResolvedValue([material]);

      const { req, res, next } = mockReqResNext(
        {},
        {},
        { supplier_id: '3', page: '1', limit: '20' },
      );
      await controller.getAll(req, res, next);

      expect(prisma.material.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ supplierId: 3 }),
        }),
      );
    });

    it('filters by search term', async () => {
      const material = mockMaterial({ name: 'Widget', stock: [] });
      prisma.material.findMany.mockResolvedValue([material]);

      const { req, res, next } = mockReqResNext(
        {},
        {},
        { search: 'widget', page: '1', limit: '20' },
      );
      await controller.getAll(req, res, next);

      expect(prisma.material.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({ name: expect.objectContaining({ contains: 'widget' }) }),
            ]),
          }),
        }),
      );
    });

    it('shows archived materials when show_archived=true', async () => {
      const material = mockMaterial({ isActive: false, stock: [] });
      prisma.material.findMany.mockResolvedValue([material]);

      const { req, res, next } = mockReqResNext(
        {},
        {},
        { show_archived: 'true', page: '1', limit: '20' },
      );
      await controller.getAll(req, res, next);

      expect(prisma.material.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {},
        }),
      );
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.material.findMany.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getAll(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });

    it('applies pagination correctly', async () => {
      const material1 = mockMaterial({ id: 1, stock: [mockStock({ id: 1 })] });
      const material2 = mockMaterial({ id: 2, stock: [mockStock({ id: 2, materialId: 2 })] });
      const material3 = mockMaterial({ id: 3, stock: [mockStock({ id: 3, materialId: 3 })] });
      prisma.material.findMany.mockResolvedValue([material1, material2, material3]);

      const { req, res, next } = mockReqResNext({}, {}, { page: '2', limit: '2' });
      await controller.getAll(req, res, next);

      const payload = res.json.mock.calls[0][0];
      expect(payload.data).toHaveLength(1); // Only material 3
      expect(payload.pagination.page).toBe(2);
      expect(payload.pagination.total).toBe(3);
      expect(payload.pagination.hasNext).toBe(false);
      expect(payload.pagination.hasPrev).toBe(true);
    });

    it('expands materials with multiple warehouses as separate rows', async () => {
      const stock1 = mockStock({
        id: 1,
        warehouseId: 1,
        warehouse: { id: 1, name: 'Warehouse A', code: 'A' },
      });
      const stock2 = mockStock({
        id: 2,
        warehouseId: 2,
        warehouse: { id: 2, name: 'Warehouse B', code: 'B' },
      });
      const material = mockMaterial({ id: 1, stock: [stock1, stock2] });
      prisma.material.findMany.mockResolvedValue([material]);

      const { req, res, next } = mockReqResNext({}, {}, { page: '1', limit: '20' });
      await controller.getAll(req, res, next);

      const payload = res.json.mock.calls[0][0];
      expect(payload.data).toHaveLength(2);
      expect(payload.data[0]).toEqual(expect.objectContaining({ warehouse_name: 'Warehouse A' }));
      expect(payload.data[1]).toEqual(expect.objectContaining({ warehouse_name: 'Warehouse B' }));
      expect(payload.pagination.total).toBe(2);
    });
  });

  // ---------------------------------------------------------------------------
  // getById
  // ---------------------------------------------------------------------------
  describe('getById', () => {
    it('returns material with stocks array', async () => {
      const stock1 = mockStock({ id: 1, warehouseId: 1 });
      const stock2 = mockStock({ id: 2, warehouseId: 2 });
      const material = mockMaterial({
        stock: [stock1, stock2],
      });

      prisma.material.findUnique.mockResolvedValue(material);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getById(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 1,
          name: 'Test Material',
          stocks: expect.arrayContaining([
            expect.objectContaining({ material_id: 1, warehouse_id: 1 }),
            expect.objectContaining({ material_id: 1, warehouse_id: 2 }),
          ]),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 404 when not found', async () => {
      prisma.material.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.getById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Material not found.' });
      expect(next).not.toHaveBeenCalled();
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.material.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getById(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // create
  // ---------------------------------------------------------------------------
  describe('create', () => {
    it('returns 400 when warehouse_stocks is not provided (required field)', async () => {
      const body = {
        name: 'Test Material',
        sku: 'SKU-001',
        category_id: 1,
        unit: 'pcs',
        unit_price: 9.99,
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ error: 'At least one warehouse stock is required' }),
      );
      // material.create should not be called
      expect(prisma.material.create).not.toHaveBeenCalled();
    });

    it('creates a material with warehouse_stocks array', async () => {
      const created = mockMaterial();
      const stocks = [
        mockStock({ id: 1, warehouseId: 1, quantity: 100 }),
        mockStock({ id: 2, warehouseId: 2, quantity: 50 }),
      ];
      prisma.material.create.mockResolvedValue(created);
      prisma.stock.create.mockResolvedValueOnce(stocks[0]).mockResolvedValueOnce(stocks[1]);

      const body = {
        name: 'Test Material',
        sku: 'SKU-001',
        unit: 'pcs',
        warehouse_stocks: [
          { warehouse_id: 1, quantity: 100, minimum_stock: 10 },
          { warehouse_id: 2, quantity: 50, minimum_stock: 5 },
        ],
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(prisma.stock.create).toHaveBeenCalledTimes(2);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Material created.',
          material: expect.objectContaining({
            stocks: expect.arrayContaining([
              expect.objectContaining({ quantity: 100 }),
              expect.objectContaining({ quantity: 50 }),
            ]),
          }),
        }),
      );
    });

    it('creates a material with purchase_unit and conversion_factor', async () => {
      const created = mockMaterial({ purchaseUnit: 'box', conversionFactor: 50 });
      const stock = mockStock({ id: 1, warehouseId: 1, quantity: 100 });
      prisma.material.create.mockResolvedValue(created);
      prisma.stock.create.mockResolvedValue(stock);

      const body = {
        name: 'Test Material',
        sku: 'SKU-001',
        unit: 'pcs',
        purchase_unit: 'box',
        conversion_factor: '50',
        warehouse_stocks: [{ warehouse_id: 1, quantity: 100, minimum_stock: 10 }],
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

      const { req, res, next } = mockReqResNext({
        name: 'X',
        sku: 'SKU-DUP',
        unit: 'pcs',
        warehouse_stocks: [{ warehouse_id: 1, quantity: 100 }],
      });
      await controller.create(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });

    it('handles warehouse_stocks creation failure', async () => {
      const created = mockMaterial();
      prisma.material.create.mockResolvedValue(created);
      prisma.stock.create.mockRejectedValue(new Error('FK constraint failed'));

      const body = {
        name: 'Test Material',
        sku: 'SKU-001',
        unit: 'pcs',
        warehouse_stocks: [{ warehouse_id: 999, quantity: 100 }],
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  // ---------------------------------------------------------------------------
  // update
  // ---------------------------------------------------------------------------
  describe('update', () => {
    it('updates material fields', async () => {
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

    it('updates category and supplier', async () => {
      const existing = mockMaterial({ categoryId: 1, supplierId: 1 });
      const updated = mockMaterial({ categoryId: 2, supplierId: 3 });
      prisma.material.findUnique.mockResolvedValue(existing);
      prisma.material.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext(
        { category_id: '2', supplier_id: '3' },
        { id: '1' },
      );
      await controller.update(req, res, next);

      expect(prisma.material.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ categoryId: 2, supplierId: 3 }),
        }),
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
    });

    it('updates is_active field', async () => {
      const existing = mockMaterial({ isActive: true });
      const updated = mockMaterial({ isActive: false });
      prisma.material.findUnique.mockResolvedValue(existing);
      prisma.material.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext({ is_active: false }, { id: '1' });
      await controller.update(req, res, next);

      expect(prisma.material.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ isActive: false }),
        }),
      );
    });

    it('passes DB errors to next()', async () => {
      const existing = mockMaterial();
      prisma.material.findUnique.mockResolvedValue(existing);
      const err = new Error('Update failed');
      prisma.material.update.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({ name: 'Updated' }, { id: '1' });
      await controller.update(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // archive
  // ---------------------------------------------------------------------------
  describe('archive', () => {
    it('soft-archives a material', async () => {
      prisma.material.update.mockResolvedValue({ id: 1, isActive: false });
      prisma.stock.updateMany.mockResolvedValue({ count: 2 });

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.archive(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ message: 'Material archived.' });
      expect(auditLog).toHaveBeenCalledWith('user-1', 'ARCHIVE', 'material', '1', null, null, req);
    });

    it('archives a single stock location when stock_id is provided', async () => {
      prisma.stock.findUnique.mockResolvedValue(mockStock({ id: 11, materialId: 1 }));
      prisma.stock.update.mockResolvedValue(mockStock({ id: 11, materialId: 1, isActive: false }));
      prisma.stock.count.mockResolvedValue(1);

      const { req, res, next } = mockReqResNext({}, { id: '1' }, { stock_id: '11' });
      await controller.archive(req, res, next);

      expect(prisma.stock.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 11 },
          data: { isActive: false },
        }),
      );
      expect(prisma.material.update).not.toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith({ message: 'Location archived.' });
      expect(auditLog).toHaveBeenCalledWith('user-1', 'ARCHIVE', 'stock', '11', null, null, req);
    });

    it('returns 404 when material not found', async () => {
      prisma.material.update.mockRejectedValue({ code: 'P2025' });

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.archive(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Material not found.' });
    });

    it('passes non-P2025 errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.material.update.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.archive(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // restore
  // ---------------------------------------------------------------------------
  describe('restore', () => {
    it('restores an archived material', async () => {
      const existing = mockMaterial({ isActive: false });
      const restored = mockMaterial({ isActive: true });
      prisma.material.findUnique.mockResolvedValue(existing);
      prisma.material.update.mockResolvedValue(restored);
      prisma.stock.updateMany.mockResolvedValue({ count: 2 });

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.restore(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ message: 'Material restored.' });
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'RESTORE',
        'material',
        '1',
        existing,
        restored,
        req,
      );
    });

    it('restores a single stock location when stock_id is provided', async () => {
      prisma.stock.findUnique.mockResolvedValue(
        mockStock({ id: 11, materialId: 1, isActive: false }),
      );
      prisma.stock.update.mockResolvedValue(mockStock({ id: 11, materialId: 1, isActive: true }));
      prisma.material.update.mockResolvedValue(mockMaterial({ isActive: true }));

      const { req, res, next } = mockReqResNext({}, { id: '1' }, { stock_id: '11' });
      await controller.restore(req, res, next);

      expect(prisma.stock.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 11 },
          data: { isActive: true },
        }),
      );
      expect(res.json).toHaveBeenCalledWith({ message: 'Location restored.' });
      expect(auditLog).toHaveBeenCalledWith('user-1', 'RESTORE', 'stock', '11', null, null, req);
    });

    it('returns 404 when material not found', async () => {
      prisma.material.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.restore(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Material not found.' });
    });
  });

  // ---------------------------------------------------------------------------
  // getLowStock
  // ---------------------------------------------------------------------------
  describe('getLowStock', () => {
    it('returns only low-stock materials', async () => {
      const lowStock = mockStock({ id: 1, quantity: 5, minimumStock: 10 });
      const okStock = mockStock({ id: 2, quantity: 100, minimumStock: 10 });
      prisma.stock.findMany.mockResolvedValue([lowStock, okStock]);

      const { req, res, next } = mockReqResNext();
      await controller.getLowStock(req, res, next);

      const payload = res.json.mock.calls[0][0];
      expect(payload).toHaveLength(1);
      expect(payload[0].id).toBe(1);
      expect(payload[0].quantity).toBe(5);
    });

    it('sorts by stock ratio (quantity/minimum_stock)', async () => {
      const stock1 = mockStock({ id: 1, materialId: 1, quantity: 2, minimumStock: 10 }); // ratio 0.2
      const stock2 = mockStock({ id: 2, materialId: 2, quantity: 5, minimumStock: 10 }); // ratio 0.5
      prisma.stock.findMany.mockResolvedValue([stock2, stock1]); // Out of order

      const { req, res, next } = mockReqResNext();
      await controller.getLowStock(req, res, next);

      // After filtering, stock1 (ratio 0.2) should come before stock2 (ratio 0.5)
      const payload = res.json.mock.calls[0][0];
      expect(payload[0].id).toBe(1); // Lowest ratio first
      expect(payload[1].id).toBe(2);
    });

    it('filters only active materials', async () => {
      const stock = mockStock({ material: mockMaterial({ isActive: true }) });
      prisma.stock.findMany.mockResolvedValue([stock]);

      const { req, res, next } = mockReqResNext();
      await controller.getLowStock(req, res, next);

      expect(prisma.stock.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            material: expect.objectContaining({ isActive: true }),
          }),
        }),
      );
    });

    it('returns empty array when no low-stock items', async () => {
      const okStock = mockStock({ quantity: 100, minimumStock: 10 });
      prisma.stock.findMany.mockResolvedValue([okStock]);

      const { req, res, next } = mockReqResNext();
      await controller.getLowStock(req, res, next);

      const payload = res.json.mock.calls[0][0];
      expect(payload).toHaveLength(0);
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.stock.findMany.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext();
      await controller.getLowStock(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });

    it('handles zero minimum_stock correctly', async () => {
      const stock = mockStock({ quantity: 0, minimumStock: 0 });
      prisma.stock.findMany.mockResolvedValue([stock]);

      const { req, res, next } = mockReqResNext();
      await controller.getLowStock(req, res, next);

      const payload = res.json.mock.calls[0][0];
      // quantity (0) <= minimumStock (0), so it's included
      expect(payload).toHaveLength(1);
    });
  });

  // ---------------------------------------------------------------------------
  // getByBarcode
  // ---------------------------------------------------------------------------
  describe('getByBarcode', () => {
    it('returns material by barcode with stocks array', async () => {
      const stocks = [mockStock({ id: 1, warehouseId: 1 }), mockStock({ id: 2, warehouseId: 2 })];
      const material = mockMaterial({
        barcode: 'BAR-001',
        stock: stocks,
      });
      prisma.material.findUnique.mockResolvedValue(material);

      const { req, res, next } = mockReqResNext({}, { barcode: 'BAR-001' });
      await controller.getByBarcode(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 1,
          barcode: 'BAR-001',
          stocks: expect.arrayContaining([
            expect.objectContaining({ warehouse_id: 1 }),
            expect.objectContaining({ warehouse_id: 2 }),
          ]),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 404 when barcode not found', async () => {
      prisma.material.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { barcode: 'UNKNOWN' });
      await controller.getByBarcode(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Material not found for this barcode.',
      });
      expect(next).not.toHaveBeenCalled();
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.material.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { barcode: 'BAR-001' });
      await controller.getByBarcode(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });
});
