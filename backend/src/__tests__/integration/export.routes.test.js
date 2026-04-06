'use strict';

const request = require('supertest');

jest.mock('../../config/prisma');
jest.mock('puppeteer');

const prisma = require('../../config/prisma');
const puppeteer = require('puppeteer');
const { authHeader, mockUser } = require('../helpers/auth');
const app = require('../../app');

const mockPurchaseOrder = (overrides = {}) => ({
  id: 'po-uuid-1',
  orderNumber: 'PO-2026-0001-TEST',
  status: 'approved',
  totalAmount: 1500,
  expectedDelivery: new Date('2026-04-10T00:00:00.000Z'),
  notes: 'Deliver to receiving bay',
  createdAt: new Date('2026-04-01T08:00:00.000Z'),
  approvedAt: new Date('2026-04-02T09:00:00.000Z'),
  supplier: { name: 'Acme Industrial Supply' },
  warehouse: { name: 'Main Warehouse' },
  creator: { firstName: 'Alice', lastName: 'Manager' },
  approver: { firstName: 'Bob', lastName: 'Admin' },
  items: [
    {
      id: 1,
      quantity: 5,
      receivedQuantity: 2,
      unitPrice: 200,
      totalPrice: 1000,
      material: { name: 'Steel Plate', sku: 'MAT-001', unit: 'pcs' },
    },
  ],
  ...overrides,
});

const setupPuppeteerMock = (buffer = Buffer.from('pdf-data')) => {
  const page = {
    setContent: jest.fn().mockResolvedValue(undefined),
    emulateMediaType: jest.fn().mockResolvedValue(undefined),
    pdf: jest.fn().mockResolvedValue(buffer),
  };

  const browser = {
    newPage: jest.fn().mockResolvedValue(page),
    close: jest.fn().mockResolvedValue(undefined),
  };

  puppeteer.launch.mockResolvedValue(browser);
};

describe('Export routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user.findUnique.mockResolvedValue(mockUser());
    setupPuppeteerMock();
  });

  describe('GET /api/export/purchase-orders/:id/pdf', () => {
    it('returns 200 and PDF content for admin/manager', async () => {
      prisma.purchaseOrder.findUnique.mockResolvedValue(mockPurchaseOrder());

      const res = await request(app)
        .get('/api/export/purchase-orders/po-uuid-1/pdf')
        .set(authHeader());

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('application/pdf');
      expect(res.headers['content-disposition']).toContain('attachment; filename=');
      expect(Buffer.isBuffer(res.body)).toBe(true);
      expect(puppeteer.launch).toHaveBeenCalled();
    });

    it('returns 404 when PO does not exist', async () => {
      prisma.purchaseOrder.findUnique.mockResolvedValue(null);

      const res = await request(app)
        .get('/api/export/purchase-orders/missing-id/pdf')
        .set(authHeader());

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: 'Purchase order not found.' });
    });

    it('returns 403 for staff role', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser({ role: { name: 'staff' }, roleId: 3 }));

      const res = await request(app)
        .get('/api/export/purchase-orders/po-uuid-1/pdf')
        .set(authHeader('user-1', 'staff'));

      expect(res.status).toBe(403);
    });

    it('returns 401 without auth token', async () => {
      const res = await request(app).get('/api/export/purchase-orders/po-uuid-1/pdf');

      expect(res.status).toBe(401);
    });
  });
});
