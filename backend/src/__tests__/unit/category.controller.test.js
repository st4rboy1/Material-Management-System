'use strict';

jest.mock('../../config/prisma');
jest.mock('../../utils/auditLog');

const prisma = require('../../config/prisma');
const auditLog = require('../../utils/auditLog');
const controller = require('../../controllers/category.controller');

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

const mockCategory = (overrides = {}) => ({
  id: 1,
  name: 'Electronics',
  description: 'Electronic components',
  color: '#FF0000',
  parentId: null,
  isActive: true,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
  parent: null,
  _count: { materials: 5 },
  ...overrides,
});

describe('category.controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
  });

  // ---------------------------------------------------------------------------
  // getAll
  // ---------------------------------------------------------------------------
  describe('getAll', () => {
    it('returns active categories by default', async () => {
      const cat = mockCategory();
      prisma.category.findMany.mockResolvedValue([cat]);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getAll(req, res, next);

      expect(res.json).toHaveBeenCalledWith([
        expect.objectContaining({ id: 1, name: 'Electronics', material_count: 5 }),
      ]);
      expect(next).not.toHaveBeenCalled();
    });

    it('returns archived categories when show_archived=true', async () => {
      prisma.category.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext({}, {}, { show_archived: 'true' });
      await controller.getAll(req, res, next);

      expect(prisma.category.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ isActive: false }) }),
      );
    });

    it('applies search filter', async () => {
      prisma.category.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext({}, {}, { search: 'elec' });
      await controller.getAll(req, res, next);

      expect(prisma.category.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            name: { contains: 'elec', mode: 'insensitive' },
          }),
        }),
      );
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.category.findMany.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getAll(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getById
  // ---------------------------------------------------------------------------
  describe('getById', () => {
    it('returns category when found', async () => {
      prisma.category.findUnique.mockResolvedValue(mockCategory());

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getById(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ id: 1, name: 'Electronics' }),
      );
    });

    it('returns 404 when not found', async () => {
      prisma.category.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.getById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Category not found.' });
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.category.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getById(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getMaterials
  // ---------------------------------------------------------------------------
  describe('getMaterials', () => {
    it('returns category with its materials', async () => {
      const cat = mockCategory();
      const material = {
        id: 10,
        name: 'Resistor',
        sku: 'RES-001',
        barcode: 'BAR-010',
        unit: 'pcs',
        unitPrice: 0.5,
        supplier: { name: 'Acme' },
        stock: [
          {
            quantity: 50,
            minimumStock: 10,
            warehouse: { name: 'Main' },
          },
        ],
      };
      prisma.category.findUnique.mockResolvedValue(cat);
      prisma.material.findMany.mockResolvedValue([material]);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getMaterials(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 1,
          name: 'Electronics',
          materials: expect.arrayContaining([
            expect.objectContaining({ id: 10, name: 'Resistor' }),
          ]),
          total_items: 1,
        }),
      );
    });

    it('returns 404 when category not found', async () => {
      prisma.category.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.getMaterials(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Category not found.' });
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.category.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.getMaterials(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // create
  // ---------------------------------------------------------------------------
  describe('create', () => {
    it('creates a category and returns 201', async () => {
      const created = mockCategory();
      prisma.category.create.mockResolvedValue(created);

      const body = { name: 'Electronics', description: 'Electronic components', color: '#FF0000' };
      const { req, res, next } = mockReqResNext(body);
      await controller.create(req, res, next);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Category created.' }),
      );
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'CREATE',
        'category',
        created.id,
        null,
        created,
        req,
      );
    });

    it('passes DB errors to next()', async () => {
      const err = new Error('Unique constraint failed');
      prisma.category.create.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({ name: 'Dup' });
      await controller.create(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // update
  // ---------------------------------------------------------------------------
  describe('update', () => {
    it('updates and returns the category', async () => {
      const existing = mockCategory();
      const updated = mockCategory({ name: 'Updated Electronics' });
      prisma.category.findUnique.mockResolvedValue(existing);
      prisma.category.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext({ name: 'Updated Electronics' }, { id: '1' });
      await controller.update(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Category updated.' }),
      );
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'UPDATE',
        'category',
        '1',
        existing,
        updated,
        req,
      );
    });

    it('returns 404 when category not found', async () => {
      prisma.category.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({ name: 'X' }, { id: '999' });
      await controller.update(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Category not found.' });
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.category.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({ name: 'X' }, { id: '1' });
      await controller.update(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // archive
  // ---------------------------------------------------------------------------
  describe('archive', () => {
    it('archives a category with no active materials', async () => {
      prisma.material.count.mockResolvedValue(0);
      prisma.category.updateMany.mockResolvedValue({ count: 1 });

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.archive(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ message: 'Category archived.' });
      expect(auditLog).toHaveBeenCalledWith('user-1', 'ARCHIVE', 'category', '1', null, null, req);
    });

    it('returns 400 when category has active materials', async () => {
      prisma.material.count.mockResolvedValue(3);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.archive(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Cannot archive category with active materials.',
      });
    });

    it('returns 404 when category not found', async () => {
      prisma.material.count.mockResolvedValue(0);
      prisma.category.updateMany.mockResolvedValue({ count: 0 });

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.archive(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Category not found.' });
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
    it('restores an archived category', async () => {
      const existing = mockCategory({ isActive: false });
      const updated = mockCategory({ isActive: true });
      prisma.category.findUnique.mockResolvedValue(existing);
      prisma.category.update.mockResolvedValue(updated);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.restore(req, res, next);

      expect(res.json).toHaveBeenCalledWith({ message: 'Category restored.' });
      expect(auditLog).toHaveBeenCalledWith(
        'user-1',
        'RESTORE',
        'category',
        '1',
        existing,
        updated,
        req,
      );
    });

    it('returns 404 when category not found', async () => {
      prisma.category.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.restore(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Category not found.' });
    });

    it('passes errors to next()', async () => {
      const err = new Error('DB failure');
      prisma.category.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.restore(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });
});
