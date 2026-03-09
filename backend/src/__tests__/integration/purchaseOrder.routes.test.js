'use strict';

const request = require('supertest');

jest.mock('../../config/prisma');
jest.mock('../../utils/auditLog');

const prisma = require('../../config/prisma');
const auditLog = require('../../utils/auditLog');
const { authHeader, mockUser } = require('../helpers/auth');
const app = require('../../app');

const mockPO = (overrides = {}) => ({
  id: 'po-uuid-1',
  orderNumber: 'PO-2025-0001',
  supplierId: 1,
  warehouseId: 1,
  status: 'pending',
  totalAmount: 500.00,
  expectedDelivery: null,
  actualDelivery: null,
  notes: null,
  createdBy: 'user-1',
  approvedBy: null,
  approvedAt: null,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
  supplier: { name: 'Acme Corp' },
  warehouse: { name: 'Main Warehouse' },
  creator: { firstName: 'Alice', lastName: 'Admin' },
  approver: null,
  _count: { items: 1 },
  items: [],
  ...overrides,
});

describe('Purchase Order routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
    prisma.user.findUnique.mockResolvedValue(mockUser());
  });

  // ---------------------------------------------------------------------------
  // GET /api/purchase-orders
  // ---------------------------------------------------------------------------
  describe('GET /api/purchase-orders', () => {
    it('returns 200 with paginated results', async () => {
      prisma.purchaseOrder.count.mockResolvedValue(1);
      prisma.purchaseOrder.findMany.mockResolvedValue([mockPO()]);

      const res = await request(app)
        .get('/api/purchase-orders')
        .set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body.data[0]).toMatchObject({ order_number: 'PO-2025-0001', status: 'pending' });
    });

    it('returns 401 without token', async () => {
      const res = await request(app).get('/api/purchase-orders');
      expect(res.status).toBe(401);
    });
  });

  // ---------------------------------------------------------------------------
  // GET /api/purchase-orders/:id
  // ---------------------------------------------------------------------------
  describe('GET /api/purchase-orders/:id', () => {
    it('returns the PO', async () => {
      prisma.purchaseOrder.findUnique.mockResolvedValue(mockPO());

      const res = await request(app)
        .get('/api/purchase-orders/po-uuid-1')
        .set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: 'po-uuid-1' });
    });

    it('returns 404 when not found', async () => {
      prisma.purchaseOrder.findUnique.mockResolvedValue(null);

      const res = await request(app)
        .get('/api/purchase-orders/nonexistent')
        .set(authHeader());

      expect(res.status).toBe(404);
    });
  });

  // ---------------------------------------------------------------------------
  // PUT /api/purchase-orders/:id/reject
  // ---------------------------------------------------------------------------
  describe('PUT /api/purchase-orders/:id/reject', () => {
    it('rejects a pending PO', async () => {
      prisma.purchaseOrder.findUnique.mockResolvedValue(mockPO());
      prisma.purchaseOrder.update.mockResolvedValue(mockPO({ status: 'rejected' }));

      const res = await request(app)
        .put('/api/purchase-orders/po-uuid-1/reject')
        .set(authHeader())
        .send({ reason: 'Wrong items' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('message', 'Purchase order rejected.');
    });

    it('returns 400 when PO is already approved', async () => {
      prisma.purchaseOrder.findUnique.mockResolvedValue(mockPO({ status: 'approved' }));

      const res = await request(app)
        .put('/api/purchase-orders/po-uuid-1/reject')
        .set(authHeader())
        .send({ reason: 'Too late' });

      expect(res.status).toBe(400);
    });
  });

  // ---------------------------------------------------------------------------
  // PUT /api/purchase-orders/:id/receive
  // ---------------------------------------------------------------------------
  describe('PUT /api/purchase-orders/:id/receive', () => {
    it('receives an approved PO', async () => {
      prisma.$transaction.mockResolvedValue(undefined);

      const res = await request(app)
        .put('/api/purchase-orders/po-uuid-1/receive')
        .set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('message', 'Purchase order marked as received and stock updated.');
    });

    it('returns 400 when PO is not approved', async () => {
      prisma.$transaction.mockRejectedValue({
        status: 400,
        message: 'Only approved orders can be marked as received. Current status: pending',
      });

      const res = await request(app)
        .put('/api/purchase-orders/po-uuid-1/receive')
        .set(authHeader());

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });
  });

  // ---------------------------------------------------------------------------
  // PUT /api/purchase-orders/:id/cancel
  // ---------------------------------------------------------------------------
  describe('PUT /api/purchase-orders/:id/cancel', () => {
    it('cancels a pending PO', async () => {
      prisma.purchaseOrder.findUnique.mockResolvedValue(mockPO());
      prisma.purchaseOrder.update.mockResolvedValue(mockPO({ status: 'cancelled' }));

      const res = await request(app)
        .put('/api/purchase-orders/po-uuid-1/cancel')
        .set(authHeader())
        .send({ reason: 'Not needed' });

      expect(res.status).toBe(200);
    });
  });

  // ---------------------------------------------------------------------------
  // DELETE /api/purchase-orders/:id
  // ---------------------------------------------------------------------------
  describe('PATCH /api/purchase-orders/:id', () => {
    it('archives a pending PO (admin)', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser());
      prisma.purchaseOrder.findUnique.mockResolvedValue(mockPO());
      prisma.purchaseOrder.update.mockResolvedValue({ ...mockPO(), isActive: false });

      const res = await request(app)
        .patch('/api/purchase-orders/po-uuid-1')
        .set(authHeader());

      expect(res.status).toBe(200);
    });

    it('returns 403 for staff role', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser({ role: { name: 'staff' }, roleId: 3 }));

      const res = await request(app)
        .patch('/api/purchase-orders/po-uuid-1')
        .set(authHeader('user-1', 'staff'));

      expect(res.status).toBe(403);
    });
  });
});
