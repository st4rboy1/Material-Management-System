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

describe('Material routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
    // Auth middleware always resolves a valid admin user
    prisma.user.findUnique.mockResolvedValue(mockUser());
    prisma.warehouse.findUnique.mockResolvedValue({
      id: 1,
      name: 'J Plaza Room 101',
      code: 'JPZ-RM101',
      isActive: true,
      warehouseType: 'subwarehouse',
      parentWarehouseId: 10,
    });
  });

  // ---------------------------------------------------------------------------
  // GET /api/materials
  // ---------------------------------------------------------------------------
  describe('GET /api/materials', () => {
    it('returns 200 with paginated materials (authenticated)', async () => {
      prisma.material.findMany.mockResolvedValue([mockMaterial()]);
      prisma.material.count.mockResolvedValue(1);

      const res = await request(app).get('/api/materials').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('data');
      expect(res.body.data[0]).toMatchObject({ name: 'Test Material', sku: 'SKU-001' });
      expect(res.body.pagination).toMatchObject({ total: 1 });
    });

    it('returns 401 without auth token', async () => {
      const res = await request(app).get('/api/materials');
      expect(res.status).toBe(401);
    });
  });

  // ---------------------------------------------------------------------------
  // GET /api/materials/:id
  // ---------------------------------------------------------------------------
  describe('GET /api/materials/:id', () => {
    it('returns 200 with material data', async () => {
      prisma.material.findUnique.mockResolvedValue(mockMaterial());

      const res = await request(app).get('/api/materials/1').set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: 1, name: 'Test Material' });
    });

    it('returns 404 when material does not exist', async () => {
      prisma.material.findUnique.mockResolvedValue(null);

      const res = await request(app).get('/api/materials/9999').set(authHeader());

      expect(res.status).toBe(404);
    });
  });

  // ---------------------------------------------------------------------------
  // POST /api/materials
  // ---------------------------------------------------------------------------
  describe('POST /api/materials', () => {
    it('returns 201 on successful creation (admin)', async () => {
      const created = mockMaterial();
      prisma.material.create.mockResolvedValue(created);

      const res = await request(app)
        .post('/api/materials')
        .set(authHeader())
        .send({ name: 'Test Material', sku: 'SKU-001', unit: 'pcs', warehouse_id: 1 });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('message', 'Material created.');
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
    it('returns 200 on update', async () => {
      prisma.material.findUnique.mockResolvedValue(mockMaterial());
      prisma.material.update.mockResolvedValue(mockMaterial({ name: 'Updated' }));

      const res = await request(app)
        .put('/api/materials/1')
        .set(authHeader())
        .send({ name: 'Updated' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('message', 'Material updated.');
    });

    it('returns 404 when material does not exist', async () => {
      prisma.material.findUnique.mockResolvedValue(null);

      const res = await request(app)
        .put('/api/materials/9999')
        .set(authHeader())
        .send({ name: 'X' });

      expect(res.status).toBe(404);
    });
  });

  // ---------------------------------------------------------------------------
  // DELETE /api/materials/:id
  // ---------------------------------------------------------------------------
  describe('DELETE /api/materials/:id', () => {
    it('returns 200 on soft delete', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser());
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
});
