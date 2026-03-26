'use strict';

const request = require('supertest');
const app = require('../../app');
const { authHeader, mockUser } = require('../helpers/auth');

jest.mock('../../config/prisma');
const prisma = require('../../config/prisma');

describe('POST /api/transactions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Mock user lookup for auth middleware
    prisma.user.findUnique.mockResolvedValue(mockUser());
  });

  describe('Department validation', () => {
    it('allows issue transactions without department_id (optional field)', async () => {
      const txClient = {
        $queryRaw: jest.fn().mockResolvedValue([{ quantity: 100 }]),
        material: {
          findUnique: jest
            .fn()
            .mockResolvedValue({
              id: 1,
              receivingWarehouseId: null,
              sku: 'SKU-001',
              unit_price: 10,
            }),
          findFirst: jest.fn().mockResolvedValue(null),
          update: jest.fn().mockResolvedValue({}),
        },
        stock: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({ id: 1, quantity: 0 }),
          update: jest.fn().mockResolvedValue({}),
        },
        transaction: {
          create: jest.fn().mockResolvedValue({
            id: 'txn-1',
            type: 'issue',
            departmentId: null,
          }),
        },
      };
      prisma.user.findUnique.mockResolvedValue(mockUser());
      prisma.$transaction.mockImplementation(async (cb) => cb(txClient));

      const res = await request(app).post('/api/transactions').set(authHeader()).send({
        material_id: 1,
        type: 'issue',
        quantity: 10,
      });

      expect(res.status).toBe(201);
      expect(res.body.message).toBe('Transaction created.');
    });

    it('accepts valid issue transaction with department_id', async () => {
      // Mock the transaction creation flow
      const txClient = {
        $queryRaw: jest.fn().mockResolvedValue([{ quantity: 100 }]),
        material: {
          findUnique: jest
            .fn()
            .mockResolvedValue({
              id: 1,
              receivingWarehouseId: null,
              sku: 'SKU-001',
              unit_price: 10,
            }),
          findFirst: jest.fn().mockResolvedValue(null),
          update: jest.fn().mockResolvedValue({}),
        },
        stock: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({ id: 1, quantity: 0 }),
          update: jest.fn().mockResolvedValue({}),
        },
        transaction: {
          create: jest.fn().mockResolvedValue({
            id: 'txn-1',
            type: 'issue',
            departmentId: 1,
          }),
        },
      };
      prisma.$transaction.mockImplementation(async (cb) => cb(txClient));

      const res = await request(app).post('/api/transactions').set(authHeader()).send({
        material_id: 1,
        type: 'issue',
        quantity: 10,
        department_id: 1,
      });

      expect(res.status).toBe(201);
      expect(res.body.message).toBe('Transaction created.');
    });

    it('allows purchase transactions without department_id', async () => {
      const txClient = {
        $queryRaw: jest.fn().mockResolvedValue([{ quantity: 100 }]),
        material: {
          findUnique: jest
            .fn()
            .mockResolvedValue({
              id: 1,
              receivingWarehouseId: null,
              sku: 'SKU-001',
              unit_price: 10,
            }),
          findFirst: jest.fn().mockResolvedValue(null),
          update: jest.fn().mockResolvedValue({}),
        },
        stock: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({ id: 1, quantity: 0 }),
          update: jest.fn().mockResolvedValue({}),
        },
        transaction: {
          create: jest.fn().mockResolvedValue({
            id: 'txn-1',
            type: 'purchase',
          }),
        },
      };
      prisma.$transaction.mockImplementation(async (cb) => cb(txClient));

      const res = await request(app).post('/api/transactions').set(authHeader()).send({
        material_id: 1,
        type: 'purchase',
        quantity: 10,
        // No department_id needed for purchase
      });

      expect(res.status).toBe(201);
      expect(res.body.message).toBe('Transaction created.');
    });
  });

  describe('Transfer validation', () => {
    it('requires from_warehouse_id for transfer transactions', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser());

      const res = await request(app).post('/api/transactions').set(authHeader()).send({
        material_id: 1,
        type: 'transfer',
        quantity: 10,
        to_warehouse_id: 2,
        // Missing from_warehouse_id
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe(
        'Both from_warehouse_id and to_warehouse_id are required for transfers.',
      );
    });

    it('requires to_warehouse_id for transfer transactions', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser());

      const res = await request(app).post('/api/transactions').set(authHeader()).send({
        material_id: 1,
        type: 'transfer',
        quantity: 10,
        from_warehouse_id: 1,
        // Missing to_warehouse_id
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe(
        'Both from_warehouse_id and to_warehouse_id are required for transfers.',
      );
    });

    it('accepts valid transfer transaction with both warehouse IDs', async () => {
      const sourceMaterial = {
        id: 1,
        sku: 'MAT-001',
        quantity: 100,
        unit_price: 10.0,
      };
      const destinationMaterial = {
        id: 2,
        sku: 'MAT-001',
        warehouseId: 2,
        quantity: 50,
      };

      const txClient = {
        $queryRaw: jest.fn().mockResolvedValue([sourceMaterial]),
        material: {
          update: jest.fn().mockResolvedValue({}),
          findFirst: jest.fn().mockResolvedValue(destinationMaterial),
          create: jest.fn(),
        },
        transaction: {
          create: jest.fn().mockResolvedValue({
            id: 'txn-1',
            type: 'transfer',
            fromWarehouseId: 1,
            toWarehouseId: 2,
          }),
        },
      };
      prisma.$transaction.mockImplementation(async (cb) => cb(txClient));

      const res = await request(app).post('/api/transactions').set(authHeader()).send({
        material_id: 1,
        type: 'transfer',
        quantity: 30,
        from_warehouse_id: 1,
        to_warehouse_id: 2,
      });

      expect(res.status).toBe(201);
      expect(res.body.message).toBe('Transaction created.');
    });
  });

  it('returns 401 without auth header', async () => {
    const res = await request(app).post('/api/transactions').send({
      material_id: 1,
      type: 'purchase',
      quantity: 10,
    });

    expect(res.status).toBe(401);
  });
});
