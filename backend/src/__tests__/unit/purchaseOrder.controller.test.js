'use strict';

jest.mock('../../config/prisma');
jest.mock('../../utils/auditLog');

const prisma = require('../../config/prisma');
const auditLog = require('../../utils/auditLog');
const controller = require('../../controllers/purchaseOrder.controller');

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

const mockPO = (overrides = {}) => ({
  id: 'po-uuid-1',
  orderNumber: 'PO-2025-0001',
  supplierId: 1,
  warehouseId: 1,
  status: 'pending',
  totalAmount: 500.0,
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
  _count: { items: 2 },
  ...overrides,
});

describe('purchaseOrder.controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
  });

  // ---------------------------------------------------------------------------
  // getAll
  // ---------------------------------------------------------------------------
  describe('getAll', () => {
    it('returns paginated purchase orders', async () => {
      prisma.purchaseOrder.count.mockResolvedValue(1);
      prisma.purchaseOrder.findMany.mockResolvedValue([mockPO()]);

      const { req, res, next } = mockReqResNext({}, {}, { page: '1', limit: '20' });
      await controller.getAll(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({ order_number: 'PO-2025-0001', status: 'pending' }),
          ]),
          pagination: expect.objectContaining({ total: 1 }),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.purchaseOrder.count.mockRejectedValue(err);
      prisma.purchaseOrder.findMany.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getAll(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getById
  // ---------------------------------------------------------------------------
  describe('getById', () => {
    it('returns a purchase order by ID', async () => {
      const po = mockPO({ items: [] });
      prisma.purchaseOrder.findUnique.mockResolvedValue(po);

      const { req, res, next } = mockReqResNext({}, { id: 'po-uuid-1' });
      await controller.getById(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'po-uuid-1', order_number: 'PO-2025-0001' }),
      );
    });

    it('returns 404 when not found', async () => {
      prisma.purchaseOrder.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: 'nonexistent' });
      await controller.getById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Purchase order not found.' });
    });
  });

  // ---------------------------------------------------------------------------
  // create
  // ---------------------------------------------------------------------------
  describe('create', () => {
    it('creates a PO and returns 201', async () => {
      const created = mockPO();
      // Mock the transaction to resolve directly — bypasses the internal
      // generateUniqueOrderNumber helper without needing to inspect its internals
      prisma.$transaction.mockResolvedValue(created);

      const body = {
        supplier_id: 1,
        items: [{ material_id: 1, quantity: 10, unit_price: 50 }],
      };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Purchase order created.' }),
      );
    });

    it('passes DB errors to next()', async () => {
      const err = new Error('Transaction failed');
      prisma.$transaction.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({ supplier_id: 1, items: [] });
      await controller.create(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // reject
  // ---------------------------------------------------------------------------
  describe('reject', () => {
    it('rejects a pending PO', async () => {
      const po = mockPO();
      prisma.purchaseOrder.findUnique.mockResolvedValue(po);
      prisma.purchaseOrder.update.mockResolvedValue({ ...po, status: 'rejected' });

      const { req, res, next } = mockReqResNext({ reason: 'Wrong items' }, { id: 'po-uuid-1' });
      await controller.reject(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ message: 'Purchase order rejected.' });
    });

    it('returns 404 when PO not found', async () => {
      prisma.purchaseOrder.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: 'bad-id' });
      await controller.reject(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('returns 400 when PO is already approved', async () => {
      prisma.purchaseOrder.findUnique.mockResolvedValue(mockPO({ status: 'approved' }));

      const { req, res, next } = mockReqResNext({}, { id: 'po-uuid-1' });
      await controller.reject(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  // ---------------------------------------------------------------------------
  // receive
  // ---------------------------------------------------------------------------
  describe('receive', () => {
    it('marks an approved PO as received and updates stock', async () => {
      const txMock = {
        $queryRaw: jest.fn(),
        purchaseOrder: { update: jest.fn().mockResolvedValue({}) },
        purchaseOrderItem: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 1,
              materialId: 1,
              quantity: '2',
              unitPrice: '100',
              conversionFactor: '50',
              purchaseUnit: 'box',
              receivedQuantity: '0',
            },
          ]),
          update: jest.fn().mockResolvedValue({}),
        },
        stock: {
          create: jest.fn().mockResolvedValue({ id: 10, quantity: 0 }),
          update: jest.fn().mockResolvedValue({}),
        },
        transaction: { create: jest.fn().mockResolvedValue({}) },
      };
      txMock.$queryRaw
        .mockResolvedValueOnce([
          { id: 'po-uuid-1', order_number: 'PO-2026-0001', status: 'approved', warehouse_id: 1 },
        ])
        .mockResolvedValueOnce([{ id: 1, sku: 'SKU-001', unit: 'pcs', receiving_warehouse_id: 1 }])
        .mockResolvedValueOnce([]);

      prisma.$transaction.mockImplementation(async (fn) => fn(txMock));

      const { req, res, next } = mockReqResNext({}, { id: 'po-uuid-1' });
      await controller.receive(req, res, next);

      expect(res.json).toHaveBeenCalledWith({
        message: 'Purchase order fully received and stock updated.',
        status: 'received',
      });
      expect(txMock.stock.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ materialId: 1, warehouseId: 1, quantity: 0 }),
        }),
      );
      expect(txMock.stock.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ quantity: 100 }) }),
      );
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'RECEIVE',
        'purchase_order',
        'po-uuid-1',
        { status: 'approved' },
        { status: 'received' },
        req,
      );
    });

    it('records a partial delivery when only some items are received', async () => {
      const txMock = {
        $queryRaw: jest.fn(),
        purchaseOrder: { update: jest.fn().mockResolvedValue({}) },
        purchaseOrderItem: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 2,
              materialId: 2,
              quantity: '10',
              unitPrice: '5',
              conversionFactor: null,
              purchaseUnit: null,
              receivedQuantity: '0',
            },
          ]),
          update: jest.fn().mockResolvedValue({}),
        },
        stock: {
          create: jest.fn().mockResolvedValue({ id: 20, quantity: 0 }),
          update: jest.fn().mockResolvedValue({}),
        },
        transaction: { create: jest.fn().mockResolvedValue({}) },
      };
      txMock.$queryRaw
        .mockResolvedValueOnce([
          { id: 'po-uuid-1', order_number: 'PO-2026-0002', status: 'approved', warehouse_id: 1 },
        ])
        .mockResolvedValueOnce([{ id: 2, sku: 'SKU-002', unit: 'pcs', receiving_warehouse_id: 1 }])
        .mockResolvedValueOnce([]);

      prisma.$transaction.mockImplementation(async (fn) => fn(txMock));

      const { req, res, next } = mockReqResNext(
        { received_items: [{ item_id: 2, received_quantity: 5 }] },
        { id: 'po-uuid-1' },
      );
      await controller.receive(req, res, next);

      expect(txMock.stock.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ quantity: 5 }) }),
      );
      expect(txMock.purchaseOrder.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'partial' }) }),
      );
      expect(res.json).toHaveBeenCalledWith({
        message:
          'Partial delivery recorded. Stock updated for received items. Order remains open for remaining items.',
        status: 'partial',
      });
    });

    it('returns 400 when PO is still pending', async () => {
      prisma.$transaction.mockRejectedValue({
        status: 400,
        message: 'Only approved orders can be marked as received. Current status: pending',
      });

      const { req, res, next } = mockReqResNext({}, { id: 'po-uuid-1' });
      await controller.receive(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ error: expect.stringContaining('approved') }),
      );
    });

    it('returns 404 when PO not found', async () => {
      prisma.$transaction.mockRejectedValue({
        status: 404,
        message: 'Purchase order not found.',
      });

      const { req, res, next } = mockReqResNext({}, { id: 'po-uuid-1' });
      await controller.receive(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Purchase order not found.' });
    });
  });

  // ---------------------------------------------------------------------------
  // cancel
  // ---------------------------------------------------------------------------
  describe('cancel', () => {
    it('cancels a pending PO', async () => {
      const po = mockPO();
      prisma.purchaseOrder.findUnique.mockResolvedValue(po);
      prisma.purchaseOrder.update.mockResolvedValue({ ...po, status: 'cancelled' });

      const { req, res, next } = mockReqResNext({ reason: 'Not needed' }, { id: 'po-uuid-1' });
      await controller.cancel(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ message: 'Purchase order cancelled.' });
    });

    it('returns 400 when PO is approved', async () => {
      prisma.purchaseOrder.findUnique.mockResolvedValue(mockPO({ status: 'approved' }));

      const { req, res, next } = mockReqResNext({}, { id: 'po-uuid-1' });
      await controller.cancel(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  // ---------------------------------------------------------------------------
  // delete
  // ---------------------------------------------------------------------------
  describe('archive', () => {
    it('archives a pending PO', async () => {
      const po = mockPO();
      prisma.purchaseOrder.findUnique.mockResolvedValue(po);
      prisma.purchaseOrder.update.mockResolvedValue({ ...po, isActive: false });

      const { req, res, next } = mockReqResNext({}, { id: 'po-uuid-1' });
      await controller.archive(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ message: 'Purchase order archived.' });
    });

    it('returns 400 when PO is not pending', async () => {
      prisma.purchaseOrder.findUnique.mockResolvedValue(mockPO({ status: 'approved' }));

      const { req, res, next } = mockReqResNext({}, { id: 'po-uuid-1' });
      await controller.archive(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Only pending orders can be archived.' });
    });
  });
});
