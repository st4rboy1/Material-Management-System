'use strict';

jest.mock('../../config/prisma');

const prisma = require('../../config/prisma');
const controller = require('../../controllers/dashboard.controller');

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

describe('dashboard.controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // getStats
  // ---------------------------------------------------------------------------
  describe('getStats', () => {
    it('returns aggregated dashboard stats', async () => {
      prisma.material.count.mockResolvedValue(50);
      prisma.stock.findMany
        .mockResolvedValueOnce([
          // lowStockAll
          { quantity: 5, minimumStock: 10, reorderPoint: 15, maximumStock: 100 },
          { quantity: 12, minimumStock: 10, reorderPoint: 15, maximumStock: 100 },
          { quantity: 200, minimumStock: 10, reorderPoint: 15, maximumStock: 100 },
        ])
        .mockResolvedValueOnce([
          // valueRes
          { quantity: 10, material: { unitPrice: 5 } },
          { quantity: 20, material: { unitPrice: 3 } },
        ]);
      prisma.supplier.count.mockResolvedValue(10);
      prisma.transaction.count.mockResolvedValue(25);
      prisma.purchaseOrderItem.count.mockResolvedValue(6);
      prisma.warehouse.count.mockResolvedValue(2);

      const { req, res, next } = mockReqResNext();
      await controller.getStats(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          total_materials: 50,
          low_stock_count: 1, // quantity(5) <= minimumStock(10)
          reorder_alert_count: 1, // quantity(12) <= reorderPoint(15) && > minimumStock(10)
          overstock_count: 1, // quantity(200) > maximumStock(100)
          total_suppliers: 10,
          recent_transactions: 25,
          pending_purchase_orders: 6,
          total_warehouses: 2,
          total_inventory_value: 110, // 10*5 + 20*3
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.material.count.mockRejectedValue(err);
      prisma.material.findMany.mockRejectedValue(err);
      prisma.supplier.count.mockRejectedValue(err);
      prisma.transaction.count.mockRejectedValue(err);
      prisma.purchaseOrderItem.count.mockRejectedValue(err);
      prisma.warehouse.count.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext();
      await controller.getStats(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getMonthlyUsage
  // ---------------------------------------------------------------------------
  describe('getMonthlyUsage', () => {
    it('returns mapped monthly usage data', async () => {
      prisma.$queryRaw.mockResolvedValue([
        {
          month: '2025-06',
          type: 'issue',
          count: 5,
          total_quantity: BigInt(100),
          total_value: BigInt(500),
        },
      ]);

      const { req, res, next } = mockReqResNext();
      await controller.getMonthlyUsage(req, res, next);

      expect(res.json).toHaveBeenCalledWith([
        { month: '2025-06', type: 'issue', count: 5, total_quantity: 100, total_value: 500 },
      ]);
      expect(next).not.toHaveBeenCalled();
    });

    it('returns empty array when no data', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext();
      await controller.getMonthlyUsage(req, res, next);

      expect(res.json).toHaveBeenCalledWith([]);
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.$queryRaw.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext();
      await controller.getMonthlyUsage(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getStockByCategory
  // ---------------------------------------------------------------------------
  describe('getStockByCategory', () => {
    it('returns stock grouped by category', async () => {
      prisma.$queryRaw.mockResolvedValue([
        {
          category: 'Electronics',
          material_count: 10,
          total_quantity: BigInt(200),
          total_value: BigInt(5000),
        },
      ]);

      const { req, res, next } = mockReqResNext();
      await controller.getStockByCategory(req, res, next);

      expect(res.json).toHaveBeenCalledWith([
        { category: 'Electronics', material_count: 10, total_quantity: 200, total_value: 5000 },
      ]);
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.$queryRaw.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext();
      await controller.getStockByCategory(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getRecentTransactions
  // ---------------------------------------------------------------------------
  describe('getRecentTransactions', () => {
    it('returns mapped recent transactions', async () => {
      prisma.transaction.findMany.mockResolvedValue([
        {
          id: 1,
          materialId: 10,
          type: 'issue',
          quantity: 5,
          previousQuantity: 100,
          newQuantity: 95,
          unitPrice: 9.99,
          totalPrice: 49.95,
          referenceNumber: 'REF-001',
          fromWarehouseId: 1,
          toWarehouseId: null,
          notes: 'Test',
          performedBy: 'user-1',
          createdAt: new Date('2025-06-01'),
          material: { name: 'Widget', sku: 'SKU-001' },
          performer: { firstName: 'John', lastName: 'Doe' },
        },
      ]);

      const { req, res, next } = mockReqResNext();
      await controller.getRecentTransactions(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            id: 1,
            type: 'issue',
            material_name: 'Widget',
            sku: 'SKU-001',
            performed_by_name: 'John Doe',
          }),
        ]),
      );
    });

    it('handles null material and performer', async () => {
      prisma.transaction.findMany.mockResolvedValue([
        {
          id: 2,
          materialId: null,
          type: 'issue',
          quantity: 1,
          previousQuantity: null,
          newQuantity: null,
          unitPrice: null,
          totalPrice: null,
          referenceNumber: null,
          fromWarehouseId: null,
          toWarehouseId: null,
          notes: null,
          performedBy: null,
          createdAt: new Date(),
          material: null,
          performer: null,
        },
      ]);

      const { req, res, next } = mockReqResNext();
      await controller.getRecentTransactions(req, res, next);

      const row = res.json.mock.calls[0][0][0];
      expect(row.material_name).toBeNull();
      expect(row.sku).toBeNull();
      expect(row.performed_by_name).toBeNull();
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.transaction.findMany.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext();
      await controller.getRecentTransactions(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getLowStockAlerts
  // ---------------------------------------------------------------------------
  describe('getLowStockAlerts', () => {
    it('returns low stock alerts', async () => {
      prisma.$queryRaw.mockResolvedValue([
        {
          id: 1,
          name: 'Widget',
          sku: 'SKU-001',
          quantity: BigInt(3),
          minimum_stock: BigInt(10),
          unit: 'pcs',
          category_name: 'Electronics',
          warehouse_name: 'Main',
          stock_percentage: 30.0,
        },
      ]);

      const { req, res, next } = mockReqResNext();
      await controller.getLowStockAlerts(req, res, next);

      expect(res.json).toHaveBeenCalledWith([
        expect.objectContaining({
          id: 1,
          name: 'Widget',
          quantity: 3,
          minimum_stock: 10,
          stock_percentage: 30.0,
        }),
      ]);
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.$queryRaw.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext();
      await controller.getLowStockAlerts(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getReorderAlerts
  // ---------------------------------------------------------------------------
  describe('getReorderAlerts', () => {
    it('returns reorder alerts', async () => {
      prisma.$queryRaw.mockResolvedValue([
        {
          id: 1,
          name: 'Bolt',
          sku: 'SKU-B01',
          quantity: BigInt(12),
          reorder_point: BigInt(15),
          minimum_stock: BigInt(5),
          unit: 'pcs',
          supplier_name: 'Acme',
          warehouse_name: 'Main',
          stock_percentage: 80.0,
          pending_pos: 1,
        },
      ]);

      const { req, res, next } = mockReqResNext();
      await controller.getReorderAlerts(req, res, next);

      expect(res.json).toHaveBeenCalledWith([
        expect.objectContaining({
          id: 1,
          name: 'Bolt',
          quantity: 12,
          reorder_point: 15,
          pending_pos: 1,
        }),
      ]);
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.$queryRaw.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext();
      await controller.getReorderAlerts(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getOverstockAlerts
  // ---------------------------------------------------------------------------
  describe('getOverstockAlerts', () => {
    it('returns overstock alerts', async () => {
      prisma.$queryRaw.mockResolvedValue([
        {
          id: 1,
          name: 'Screw',
          sku: 'SKU-S01',
          quantity: BigInt(500),
          maximum_stock: BigInt(200),
          unit: 'pcs',
          warehouse_name: 'Main',
          excess: BigInt(300),
        },
      ]);

      const { req, res, next } = mockReqResNext();
      await controller.getOverstockAlerts(req, res, next);

      expect(res.json).toHaveBeenCalledWith([
        expect.objectContaining({
          id: 1,
          quantity: 500,
          maximum_stock: 200,
          excess: 300,
        }),
      ]);
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.$queryRaw.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext();
      await controller.getOverstockAlerts(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getStatusSummary
  // ---------------------------------------------------------------------------
  describe('getStatusSummary', () => {
    it('returns status summary', async () => {
      prisma.purchaseOrder.count
        .mockResolvedValueOnce(5) // pending
        .mockResolvedValueOnce(3) // approved
        .mockResolvedValueOnce(1) // partial_received
        .mockResolvedValueOnce(10); // received
      prisma.transaction.count
        .mockResolvedValueOnce(20) // issued
        .mockResolvedValueOnce(4); // returned
      prisma.$queryRaw.mockResolvedValue([
        { low_stock: BigInt(2), out_of_stock: BigInt(1), overstock: BigInt(3) },
      ]);

      const { req, res, next } = mockReqResNext();
      await controller.getStatusSummary(req, res, next);

      expect(res.json).toHaveBeenCalledWith({
        purchase_orders: {
          pending: 5,
          approved: 3,
          partial_received: 1,
          received: 10,
        },
        materials: {
          low_stock: 2,
          out_of_stock: 1,
          overstock: 3,
        },
        transactions: {
          issued: 20,
          returned: 4,
        },
      });
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.purchaseOrder.count.mockRejectedValue(err);
      prisma.transaction.count.mockRejectedValue(err);
      prisma.$queryRaw.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext();
      await controller.getStatusSummary(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getStockTrends
  // ---------------------------------------------------------------------------
  describe('getStockTrends', () => {
    it('returns stock trend data', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { date: '2025-06-01', stock_in: BigInt(100), stock_out: BigInt(30) },
      ]);

      const { req, res, next } = mockReqResNext();
      await controller.getStockTrends(req, res, next);

      expect(res.json).toHaveBeenCalledWith([{ date: '2025-06-01', stock_in: 100, stock_out: 30 }]);
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.$queryRaw.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext();
      await controller.getStockTrends(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });
});
