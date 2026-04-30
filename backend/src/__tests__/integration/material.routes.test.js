'use strict';

const request = require('supertest');

jest.mock('../../config/prisma');
jest.mock('../../utils/auditLog');
jest.mock('../../utils/email');

const prisma = require('../../config/prisma');
const auditLog = require('../../utils/auditLog');
const { authHeader, mockUser } = require('../helpers/auth');
const app = require('../../app');

const mockMaterial = (overrides = {}) => ({
  id: 1,
  name: 'Test Material',
  description: null,
  sku: 'SKU-001',
  barcode: 'BAR-001',
  categoryId: 1,
  supplierId: 1,
  receivingWarehouseId: 1,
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
  receivingWarehouse: { id: 1, name: 'Receiving Area', code: 'REC-001' },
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

describe('Material routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
    // Auth middleware always resolves a valid admin user
    prisma.user.findUnique.mockResolvedValue(mockUser());
  });

  // ---------------------------------------------------------------------------
  // GET /api/materials
  // ---------------------------------------------------------------------------
  describe('GET /api/materials', () => {
    it('returns 200 with paginated materials (stock-expanded rows)', async () => {
      const stock = mockStock();
      const material = mockMaterial({
        stock: [stock],
      });
      prisma.material.findMany.mockResolvedValue([material]);

      const res = await request(app).get('/api/materials').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('data');
      expect(res.body.data[0]).toMatchObject({
        name: 'Test Material',
        sku: 'SKU-001',
        quantity: 100,
        warehouse_name: 'Main Warehouse',
      });
      expect(res.body.pagination).toMatchObject({ total: 1 });
    });

    it('returns 401 without auth token', async () => {
      const res = await request(app).get('/api/materials');
      expect(res.status).toBe(401);
    });

    it('returns multiple rows for materials with multiple warehouses', async () => {
      const stock1 = mockStock({ id: 1, warehouseId: 1, quantity: 100 });
      const stock2 = mockStock({
        id: 2,
        materialId: 1,
        warehouseId: 2,
        quantity: 50,
        warehouse: { id: 2, name: 'Secondary Warehouse', code: 'SEC' },
      });
      const material = mockMaterial({
        stock: [stock1, stock2],
      });
      prisma.material.findMany.mockResolvedValue([material]);

      const res = await request(app).get('/api/materials').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.data[0].warehouse_id).toBe(1);
      expect(res.body.data[1].warehouse_id).toBe(2);
    });

    it('supports sorting by quantity without 500 errors', async () => {
      const lowQtyMaterial = mockMaterial({
        id: 1,
        sku: 'SKU-LOW',
        stock: [
          mockStock({
            id: 11,
            materialId: 1,
            warehouseId: 1,
            quantity: 10,
          }),
        ],
      });

      const highQtyMaterial = mockMaterial({
        id: 2,
        sku: 'SKU-HIGH',
        stock: [
          mockStock({
            id: 22,
            materialId: 2,
            warehouseId: 2,
            quantity: 50,
            warehouse: { id: 2, name: 'Secondary Warehouse', code: 'SEC' },
          }),
        ],
      });

      prisma.material.findMany.mockResolvedValue([lowQtyMaterial, highQtyMaterial]);

      const res = await request(app)
        .get('/api/materials?sort_by=quantity&sort_order=desc')
        .set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.data[0].quantity).toBe(50);
      expect(res.body.data[1].quantity).toBe(10);
    });

    it('when grouped=true paginates by material and keeps stock rows together', async () => {
      const stock1 = mockStock({ id: 1, materialId: 1, warehouseId: 1, quantity: 100 });
      const stock2 = mockStock({
        id: 2,
        materialId: 1,
        warehouseId: 2,
        quantity: 50,
        warehouse: { id: 2, name: 'Secondary Warehouse', code: 'SEC' },
      });
      const material = mockMaterial({
        id: 1,
        sku: 'SKU-GROUP',
        stock: [stock1, stock2],
      });

      prisma.material.findMany.mockResolvedValue([material]);

      const res = await request(app)
        .get('/api/materials?grouped=true&page=1&limit=1&sort_by=created_at&sort_order=desc')
        .set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body.pagination).toMatchObject({ total: 1, page: 1, limit: 1 });
      expect(res.body.data).toHaveLength(2);
      expect(res.body.data.every((r) => r.material_id === 1)).toBe(true);
      expect(res.body.data.map((r) => r.stock_id).sort((a, b) => a - b)).toEqual([1, 2]);
    });
  });

  // ---------------------------------------------------------------------------
  // GET /api/materials/:id
  // ---------------------------------------------------------------------------
  describe('GET /api/materials/:id', () => {
    it('returns 200 with material and stocks array', async () => {
      const stocks = [mockStock({ id: 1, warehouseId: 1 }), mockStock({ id: 2, warehouseId: 2 })];
      const material = mockMaterial({ stock: stocks });
      prisma.material.findUnique.mockResolvedValue(material);

      const res = await request(app).get('/api/materials/1').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: 1, name: 'Test Material' });
      expect(res.body.stocks).toHaveLength(2);
      expect(res.body.stocks[0].warehouse_id).toBe(1);
      expect(res.body.stocks[1].warehouse_id).toBe(2);
    });

    it('returns 404 when material does not exist', async () => {
      prisma.material.findUnique.mockResolvedValue(null);

      const res = await request(app).get('/api/materials/9999').set(authHeader());

      expect(res.status).toBe(404);
    });

    it('returns 404 when material is inactive (isActive: false)', async () => {
      const inactiveMaterial = mockMaterial({ isActive: false });
      prisma.material.findUnique.mockResolvedValue(inactiveMaterial);

      const res = await request(app).get('/api/materials/1').set(authHeader());

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error', 'Material not found.');
    });

    it('returns 400 for invalid material ID format', async () => {
      const res = await request(app).get('/api/materials/invalid').set(authHeader());

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });
  });

  // ---------------------------------------------------------------------------
  // Create Material + Immediately Fetch (Integration)
  // ---------------------------------------------------------------------------
  describe('Create material and immediately fetch by ID', () => {
    it('should allow fetching material immediately after creation', async () => {
      // Setup: new material with isActive: true
      const newMaterial = mockMaterial({
        id: 44,
        name: 'New Material',
        sku: 'SKU-044',
        isActive: true,
      });
      const newStocks = [mockStock({ id: 101, materialId: 44, warehouseId: 1 })];

      // Mock warehouse lookup for receiving_warehouse_id
      prisma.warehouse.findUnique.mockResolvedValue({
        id: 1,
        name: 'Receiving Area',
        code: 'REC-001',
      });

      // Mock material creation
      prisma.material.create.mockResolvedValue(newMaterial);
      prisma.stock.create.mockResolvedValue(newStocks[0]);

      // Step 1: Create the material
      const createRes = await request(app)
        .post('/api/materials')
        .set(authHeader())
        .send({
          name: 'New Material',
          sku: 'SKU-044',
          unit: 'pcs',
          receiving_warehouse_id: 1,
          warehouse_stocks: [{ warehouse_id: 1, quantity: 100, minimum_stock: 10 }],
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.material.id).toBe(44);

      // Step 2: Now fetch it by ID (should succeed, not 404)
      // Update the fetched material to include stocks
      const fetchedMaterial = mockMaterial({
        id: 44,
        name: 'New Material',
        sku: 'SKU-044',
        isActive: true,
        stock: newStocks,
      });
      prisma.material.findUnique.mockResolvedValue(fetchedMaterial);

      const getRes = await request(app).get('/api/materials/44').set(authHeader());

      expect(getRes.status).toBe(200);
      expect(getRes.body).toMatchObject({
        id: 44,
        name: 'New Material',
        is_active: true,
      });
      expect(getRes.body.stocks).toHaveLength(1);
    });
  });

  // ---------------------------------------------------------------------------
  // POST /api/materials
  // ---------------------------------------------------------------------------
  describe('POST /api/materials', () => {
    it('returns 400 when warehouse_stocks is empty (required field)', async () => {
      const res = await request(app)
        .post('/api/materials')
        .set(authHeader())
        .send({ name: 'Test Material', sku: 'SKU-001', unit: 'pcs', receiving_warehouse_id: 1 });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error', 'At least one warehouse stock is required');
    });

    it('returns 201 with warehouse_stocks array', async () => {
      const created = mockMaterial();
      const stocks = [
        mockStock({ id: 1, warehouseId: 1, quantity: 100 }),
        mockStock({ id: 2, warehouseId: 2, quantity: 50 }),
      ];
      prisma.warehouse.findUnique.mockResolvedValue({
        id: 1,
        name: 'Receiving Area',
        code: 'REC-001',
      });
      prisma.material.create.mockResolvedValue(created);
      prisma.stock.create.mockResolvedValueOnce(stocks[0]).mockResolvedValueOnce(stocks[1]);

      const res = await request(app)
        .post('/api/materials')
        .set(authHeader())
        .send({
          name: 'Test Material',
          sku: 'SKU-001',
          unit: 'pcs',
          receiving_warehouse_id: 1,
          warehouse_stocks: [
            { warehouse_id: 1, quantity: 100, minimum_stock: 10 },
            { warehouse_id: 2, quantity: 50, minimum_stock: 5 },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.material.stocks).toHaveLength(2);
    });

    it('returns 401 without token', async () => {
      const res = await request(app)
        .post('/api/materials')
        .send({ name: 'X', sku: 'Y', unit: 'pcs' });

      expect(res.status).toBe(401);
    });

    it('returns 403 for staff role (restricted endpoint)', async () => {
      // Override mockUser to return staff role
      prisma.user.findUnique.mockResolvedValue(mockUser({ role: { name: 'staff' } }));

      const res = await request(app)
        .post('/api/materials')
        .set(authHeader('user-1', 'staff'))
        .send({ name: 'X', sku: 'Y', unit: 'pcs' });

      expect(res.status).toBe(403);
    });
  });

  // ---------------------------------------------------------------------------
  // PUT /api/materials/:id
  // ---------------------------------------------------------------------------
  describe('PUT /api/materials/:id', () => {
    it('returns 200 on update (only material fields)', async () => {
      const existing = mockMaterial();
      const updated = mockMaterial({ name: 'Updated' });
      prisma.material.findUnique.mockResolvedValue(existing);
      prisma.material.update.mockResolvedValue(updated);

      const res = await request(app)
        .put('/api/materials/1')
        .set(authHeader())
        .send({ name: 'Updated' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('message', 'Material updated.');
      expect(res.body.material).toMatchObject({ name: 'Updated' });
    });

    it('returns 404 when material does not exist', async () => {
      prisma.material.findUnique.mockResolvedValue(null);

      const res = await request(app)
        .put('/api/materials/9999')
        .set(authHeader())
        .send({ name: 'X' });

      expect(res.status).toBe(404);
    });

    it('ignores warehouse/stock fields in update payload', async () => {
      const existing = mockMaterial();
      const updated = mockMaterial({ name: 'Updated' });
      prisma.material.findUnique.mockResolvedValue(existing);
      prisma.material.update.mockResolvedValue(updated);

      const res = await request(app)
        .put('/api/materials/1')
        .set(authHeader())
        .send({ name: 'Updated', quantity: 999, warehouse_id: 99 });

      expect(res.status).toBe(200);
      // Verify stock-related fields were NOT passed to update
      expect(prisma.material.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.not.objectContaining({
            quantity: expect.anything(),
            warehouseId: expect.anything(),
          }),
        }),
      );
    });
  });

  // ---------------------------------------------------------------------------
  // PATCH /api/materials/:id/stock/:stock_id
  // ---------------------------------------------------------------------------
  describe('PATCH /api/materials/:id/stock/:stock_id', () => {
    it('returns 200 and updates stock threshold fields', async () => {
      const existingStock = mockStock({
        id: 7,
        materialId: 1,
        minimumStock: 10,
        maximumStock: 200,
        reorderPoint: 20,
      });
      const updatedStock = mockStock({
        id: 7,
        materialId: 1,
        minimumStock: 15,
        maximumStock: 250,
        reorderPoint: 30,
      });

      prisma.stock.findFirst.mockResolvedValue(existingStock);
      prisma.stock.update.mockResolvedValue(updatedStock);

      const res = await request(app)
        .patch('/api/materials/1/stock/7')
        .set(authHeader())
        .send({ minimum_stock: 15, maximum_stock: 250, reorder_point: 30 });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('message', 'Stock settings updated.');
      expect(res.body.stock).toMatchObject({
        id: 7,
        minimum_stock: 15,
        maximum_stock: 250,
        reorder_point: 30,
      });
      expect(prisma.stock.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 7 },
          data: expect.objectContaining({
            minimumStock: 15,
            maximumStock: 250,
            reorderPoint: 30,
          }),
        }),
      );
    });

    it('returns 404 when stock does not belong to material', async () => {
      prisma.stock.findFirst.mockResolvedValue(null);

      const res = await request(app)
        .patch('/api/materials/1/stock/999')
        .set(authHeader())
        .send({ minimum_stock: 15 });

      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error', 'Stock record not found for this material.');
    });

    it('returns 400 when maximum_stock is below minimum_stock', async () => {
      const existingStock = mockStock({
        id: 8,
        materialId: 1,
        minimumStock: 10,
        maximumStock: 200,
        reorderPoint: 20,
      });
      prisma.stock.findFirst.mockResolvedValue(existingStock);

      const res = await request(app)
        .patch('/api/materials/1/stock/8')
        .set(authHeader())
        .send({ minimum_stock: 50, maximum_stock: 40 });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty(
        'error',
        'maximum_stock must be greater than or equal to minimum_stock.',
      );
    });
  });

  // ---------------------------------------------------------------------------
  // PATCH /api/materials/:id (archive)
  // ---------------------------------------------------------------------------
  describe('PATCH /api/materials/:id', () => {
    it('returns 200 on soft archive', async () => {
      prisma.material.update.mockResolvedValue({ id: 1, isActive: false });

      const res = await request(app).patch('/api/materials/1').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('message', 'Material archived.');
    });

    it('returns 404 when material not found', async () => {
      prisma.material.update.mockRejectedValue({ code: 'P2025' });

      const res = await request(app).patch('/api/materials/9999').set(authHeader());

      expect(res.status).toBe(404);
    });
  });

  // ---------------------------------------------------------------------------
  // GET /api/materials/low-stock
  // ---------------------------------------------------------------------------
  describe('GET /api/materials/low-stock', () => {
    it('returns low-stock materials with merged stock+material data', async () => {
      const lowStock = mockStock({ quantity: 5, minimumStock: 10 });
      prisma.stock.findMany.mockResolvedValue([lowStock]);

      const res = await request(app).get('/api/materials/low-stock').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0]).toMatchObject({
        id: 1,
        name: 'Test Material',
        sku: 'SKU-001',
        quantity: 5,
        warehouse_name: 'Main Warehouse',
      });
    });

    it('filters materials with quantity <= minimum_stock', async () => {
      const lowStock1 = mockStock({ id: 1, quantity: 5, minimumStock: 10 });
      const lowStock2 = mockStock({ id: 2, quantity: 10, minimumStock: 10 });
      const okStock = mockStock({ id: 3, quantity: 100, minimumStock: 10 });
      prisma.stock.findMany.mockResolvedValue([lowStock1, lowStock2, okStock]);

      const res = await request(app).get('/api/materials/low-stock').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2); // Only lowStock1 and lowStock2
    });

    it('returns 401 without auth token', async () => {
      const res = await request(app).get('/api/materials/low-stock');
      expect(res.status).toBe(401);
    });
  });

  // ---------------------------------------------------------------------------
  // GET /api/materials/barcode/:barcode
  // ---------------------------------------------------------------------------
  describe('GET /api/materials/barcode/:barcode', () => {
    it('returns material by barcode with stocks', async () => {
      const stocks = [mockStock({ id: 1, warehouseId: 1 }), mockStock({ id: 2, warehouseId: 2 })];
      const material = mockMaterial({ barcode: 'BAR-123', stock: stocks });
      prisma.material.findUnique.mockResolvedValue(material);

      const res = await request(app).get('/api/materials/barcode/BAR-123').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ barcode: 'BAR-123' });
      expect(res.body.stocks).toHaveLength(2);
    });

    it('returns 404 when barcode not found', async () => {
      prisma.material.findUnique.mockResolvedValue(null);

      const res = await request(app).get('/api/materials/barcode/UNKNOWN').set(authHeader());

      expect(res.status).toBe(404);
    });
  });
});
