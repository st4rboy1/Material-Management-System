'use strict';

jest.mock('../../config/prisma');
jest.mock('../../utils/auditLog');

const prisma = require('../../config/prisma');
const auditLog = require('../../utils/auditLog');
const controller = require('../../controllers/supplier.controller');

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

const mockSupplier = (overrides = {}) => ({
  id: 1,
  name: 'Acme Corp',
  code: 'ACME',
  contactPerson: 'John Doe',
  email: 'john@acme.com',
  phone: '555-1234',
  address: '123 Main St',
  city: 'Springfield',
  state: 'IL',
  country: 'USA',
  website: 'https://acme.com',
  taxId: 'TAX-123',
  paymentTerms: 'Net 30',
  rating: 4,
  isActive: true,
  notes: null,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
  _count: { materials: 3 },
  ...overrides,
});

describe('supplier.controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
  });

  // ---------------------------------------------------------------------------
  // getAll
  // ---------------------------------------------------------------------------
  describe('getAll', () => {
    it('returns paginated suppliers', async () => {
      const sup = mockSupplier();
      prisma.supplier.findMany.mockResolvedValue([sup]);
      prisma.supplier.count.mockResolvedValue(1);

      const { req, res, next } = mockReqResNext({}, {}, { page: '1', limit: '20' });
      await controller.getAll(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({ id: 1, name: 'Acme Corp', code: 'ACME' }),
          ]),
          pagination: expect.objectContaining({ total: 1, page: 1 }),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('returns archived suppliers when show_archived=true', async () => {
      prisma.supplier.findMany.mockResolvedValue([]);
      prisma.supplier.count.mockResolvedValue(0);

      const { req, res, next } = mockReqResNext({}, {}, { show_archived: 'true' });
      await controller.getAll(req, res, next);

      expect(prisma.supplier.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ isActive: false }) }),
      );
    });

    it('applies search filter', async () => {
      prisma.supplier.findMany.mockResolvedValue([]);
      prisma.supplier.count.mockResolvedValue(0);

      const { req, res, next } = mockReqResNext({}, {}, { search: 'acme' });
      await controller.getAll(req, res, next);

      expect(prisma.supplier.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([{ name: { contains: 'acme', mode: 'insensitive' } }]),
          }),
        }),
      );
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.supplier.findMany.mockRejectedValue(err);
      prisma.supplier.count.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getAll(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getById
  // ---------------------------------------------------------------------------
  describe('getById', () => {
    it('returns supplier when found', async () => {
      prisma.supplier.findUnique.mockResolvedValue(mockSupplier());

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getById(req, res, next);

      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ id: 1, name: 'Acme Corp' }));
    });

    it('returns 404 when not found', async () => {
      prisma.supplier.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.getById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Supplier not found.' });
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.supplier.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getById(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getPerformance
  // ---------------------------------------------------------------------------
  describe('getPerformance', () => {
    it('returns performance metrics for a supplier', async () => {
      prisma.supplier.findUnique.mockResolvedValue(mockSupplier());
      prisma.purchaseOrder.findMany.mockResolvedValue([
        {
          id: 1,
          orderNumber: 'PO-001',
          status: 'received',
          totalAmount: '1000.00',
          expectedDelivery: new Date('2025-01-10'),
          actualDelivery: new Date('2025-01-09'),
          createdAt: new Date('2025-01-01'),
        },
        {
          id: 2,
          orderNumber: 'PO-002',
          status: 'pending',
          totalAmount: '500.00',
          expectedDelivery: null,
          actualDelivery: null,
          createdAt: new Date('2025-02-01'),
        },
      ]);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getPerformance(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          supplier_id: 1,
          total_orders: 2,
          received_orders: 1,
          pending_orders: 1,
          on_time_rate: 100,
          total_received_value: 1000,
        }),
      );
    });

    it('returns null rates when no received orders', async () => {
      prisma.supplier.findUnique.mockResolvedValue(mockSupplier());
      prisma.purchaseOrder.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getPerformance(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          supplier_id: 1,
          total_orders: 0,
          received_orders: 0,
          on_time_rate: null,
          avg_lead_days: null,
        }),
      );
    });

    it('returns 404 when supplier not found', async () => {
      prisma.supplier.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.getPerformance(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Supplier not found.' });
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.supplier.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getPerformance(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // create
  // ---------------------------------------------------------------------------
  describe('create', () => {
    it('creates a supplier and returns 201', async () => {
      const created = mockSupplier();
      prisma.supplier.create.mockResolvedValue(created);

      const body = { name: 'Acme Corp', code: 'ACME', email: 'john@acme.com' };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Supplier created.' }),
      );
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'CREATE',
        'supplier',
        created.id,
        null,
        created,
        req,
      );
    });

    it('passes DB errors to next()', async () => {
      const err = new Error('Unique constraint failed');
      prisma.supplier.create.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({ name: 'Dup' });
      await controller.create(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // update
  // ---------------------------------------------------------------------------
  describe('update', () => {
    it('updates and returns the supplier', async () => {
      const existing = mockSupplier();
      const updated = mockSupplier({ name: 'Acme Inc' });
      prisma.supplier.findUnique.mockResolvedValue(existing);
      prisma.supplier.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext({ name: 'Acme Inc' }, { id: '1' });
      await controller.update(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Supplier updated.' }),
      );
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'UPDATE',
        'supplier',
        '1',
        existing,
        updated,
        req,
      );
    });

    it('returns 404 when supplier not found', async () => {
      prisma.supplier.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({ name: 'X' }, { id: '999' });
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Supplier not found.' });
    });

    it('returns 400 when no fields provided', async () => {
      prisma.supplier.findUnique.mockResolvedValue(mockSupplier());

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'No fields to update.' });
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.supplier.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({ name: 'X' }, { id: '1' });
      await controller.update(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // archive
  // ---------------------------------------------------------------------------
  describe('archive', () => {
    it('archives a supplier with no active materials', async () => {
      prisma.material.count.mockResolvedValue(0);
      prisma.supplier.updateMany.mockResolvedValue({ count: 1 });

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.archive(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ message: 'Supplier archived.' });
      expect(auditLog).toHaveBeenCalledWith('user-1', 'ARCHIVE', 'supplier', '1', null, null, req);
    });

    it('returns 400 when supplier has active materials', async () => {
      prisma.material.count.mockResolvedValue(5);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.archive(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error:
          'This supplier has 5 active materials. Please reassign or archive them before archiving the supplier.',
      });
    });

    it('returns 404 when supplier not found', async () => {
      prisma.material.count.mockResolvedValue(0);
      prisma.supplier.updateMany.mockResolvedValue({ count: 0 });

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.archive(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Supplier not found.' });
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.material.count.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.archive(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // restore
  // ---------------------------------------------------------------------------
  describe('restore', () => {
    it('restores an archived supplier', async () => {
      const existing = mockSupplier({ isActive: false });
      const updated = mockSupplier({ isActive: true });
      prisma.supplier.findUnique.mockResolvedValue(existing);
      prisma.supplier.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.restore(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ message: 'Supplier restored.' });
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'RESTORE',
        'supplier',
        '1',
        existing,
        updated,
        req,
      );
    });

    it('returns 404 when supplier not found', async () => {
      prisma.supplier.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.restore(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Supplier not found.' });
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.supplier.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.restore(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });
});
