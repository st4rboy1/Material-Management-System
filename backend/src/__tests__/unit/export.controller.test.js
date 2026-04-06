'use strict';

jest.mock('../../config/prisma');
jest.mock('exceljs');
jest.mock('qrcode');
jest.mock('puppeteer');

const prisma = require('../../config/prisma');
const ExcelJS = require('exceljs');
const QRCode = require('qrcode');
const puppeteer = require('puppeteer');
const controller = require('../../controllers/export.controller');

const mockReqResNext = (
  body = {},
  params = {},
  query = {},
  user = { id: 'user-1', role: { name: 'admin' } },
) => {
  const req = { body, params, query, user };
  const res = {
    json: jest.fn(),
    status: jest.fn().mockReturnThis(),
    setHeader: jest.fn(),
    send: jest.fn(),
  };
  const next = jest.fn();
  return { req, res, next };
};

describe('export.controller', () => {
  const setupPuppeteerMock = (pdfBuffer = Buffer.from('pdf-data')) => {
    const page = {
      setContent: jest.fn().mockResolvedValue(undefined),
      emulateMediaType: jest.fn().mockResolvedValue(undefined),
      pdf: jest.fn().mockResolvedValue(pdfBuffer),
    };

    const browser = {
      newPage: jest.fn().mockResolvedValue(page),
      close: jest.fn().mockResolvedValue(undefined),
    };

    puppeteer.launch.mockResolvedValue(browser);

    return { page, browser };
  };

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
      {
        id: 2,
        quantity: 10,
        receivedQuantity: 0,
        unitPrice: 50,
        totalPrice: 500,
        material: { name: 'Cable Tie', sku: 'MAT-002', unit: 'pack' },
      },
    ],
    ...overrides,
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // materialsExcel
  // ---------------------------------------------------------------------------
  describe('materialsExcel', () => {
    it('exports materials as Excel and sends buffer', async () => {
      const materials = [
        {
          name: 'Widget',
          sku: 'SKU-001',
          barcode: 'BAR-001',
          category: { name: 'Electronics' },
          supplier: { name: 'Acme' },
          unit: 'pcs',
          unitPrice: 9.99,
          stock: [
            {
              quantity: 50,
              minimumStock: 10,
              warehouseLocation: 'A1',
              warehouse: { name: 'Main' },
            },
          ],
        },
      ];
      prisma.material.findMany.mockResolvedValue(materials);

      const mockBuffer = Buffer.from('xlsx-data');
      const mockWorksheet = {
        columns: null,
        addRow: jest.fn(),
      };
      const mockWorkbook = {
        addWorksheet: jest.fn().mockReturnValue(mockWorksheet),
        xlsx: { writeBuffer: jest.fn().mockResolvedValue(mockBuffer) },
      };
      ExcelJS.Workbook.mockImplementation(() => mockWorkbook);

      const { req, res, next } = mockReqResNext();
      await controller.materialsExcel(req, res, next);

      expect(prisma.material.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { isActive: true },
          orderBy: { name: 'asc' },
        }),
      );
      expect(mockWorkbook.addWorksheet).toHaveBeenCalledWith('Materials');
      expect(mockWorksheet.addRow).toHaveBeenCalledTimes(1);
      expect(res.setHeader).toHaveBeenCalledWith(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      expect(res.setHeader).toHaveBeenCalledWith(
        'Content-Disposition',
        'attachment; filename=materials.xlsx',
      );
      expect(res.send).toHaveBeenCalledWith(mockBuffer);
      expect(next).not.toHaveBeenCalled();
    });

    it('handles empty materials list', async () => {
      prisma.material.findMany.mockResolvedValue([]);

      const mockWorksheet = { columns: null, addRow: jest.fn() };
      const mockWorkbook = {
        addWorksheet: jest.fn().mockReturnValue(mockWorksheet),
        xlsx: { writeBuffer: jest.fn().mockResolvedValue(Buffer.from('empty')) },
      };
      ExcelJS.Workbook.mockImplementation(() => mockWorkbook);

      const { req, res, next } = mockReqResNext();
      await controller.materialsExcel(req, res, next);

      // No rows added when materials list is empty
      expect(mockWorksheet.addRow).not.toHaveBeenCalled();
      expect(res.send).toHaveBeenCalled();
    });

    it('handles null category/supplier/warehouse', async () => {
      const materials = [
        {
          name: 'Widget',
          sku: 'SKU-001',
          barcode: null,
          category: null,
          supplier: null,
          unit: 'pcs',
          unitPrice: 5,
          stock: [
            {
              quantity: 10,
              minimumStock: 2,
              warehouseLocation: null,
              warehouse: null,
            },
          ],
        },
      ];
      prisma.material.findMany.mockResolvedValue(materials);

      const mockWorksheet = { columns: null, addRow: jest.fn() };
      const mockWorkbook = {
        addWorksheet: jest.fn().mockReturnValue(mockWorksheet),
        xlsx: { writeBuffer: jest.fn().mockResolvedValue(Buffer.from('data')) },
      };
      ExcelJS.Workbook.mockImplementation(() => mockWorkbook);

      const { req, res, next } = mockReqResNext();
      await controller.materialsExcel(req, res, next);

      expect(mockWorksheet.addRow).toHaveBeenCalledWith(
        expect.objectContaining({
          Category: '',
          Supplier: '',
          Warehouse: '',
          Location: '',
        }),
      );
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.material.findMany.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext();
      await controller.materialsExcel(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // generateQRCode
  // ---------------------------------------------------------------------------
  describe('generateQRCode', () => {
    it('generates QR code for a material', async () => {
      const material = { id: 1, name: 'Widget', sku: 'SKU-001', barcode: 'BAR-001' };
      prisma.material.findUnique.mockResolvedValue(material);
      QRCode.toDataURL.mockResolvedValue('data:image/png;base64,abc123');

      const { req, res, next } = mockReqResNext({}, { materialId: '1' });
      await controller.generateQRCode(req, res, next);

      expect(prisma.material.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
        select: { id: true, name: true, sku: true, barcode: true },
      });
      expect(QRCode.toDataURL).toHaveBeenCalledWith(JSON.stringify(material), {
        width: 300,
        margin: 2,
      });
      expect(res.json).toHaveBeenCalledWith({
        qr_code: 'data:image/png;base64,abc123',
        material,
      });
    });

    it('returns 404 when material not found', async () => {
      prisma.material.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { materialId: '999' });
      await controller.generateQRCode(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Material not found.' });
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.material.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { materialId: '1' });
      await controller.generateQRCode(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });

    it('calls next(err) when QRCode generation fails', async () => {
      const material = { id: 1, name: 'Widget', sku: 'SKU-001', barcode: 'BAR-001' };
      prisma.material.findUnique.mockResolvedValue(material);
      const err = new Error('QR generation failed');
      QRCode.toDataURL.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { materialId: '1' });
      await controller.generateQRCode(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // purchaseOrderPdf
  // ---------------------------------------------------------------------------
  describe('purchaseOrderPdf', () => {
    it('generates and downloads a PDF for purchase order', async () => {
      const pdfBuffer = Buffer.from('generated-pdf');
      const { page, browser } = setupPuppeteerMock(pdfBuffer);
      prisma.purchaseOrder.findUnique.mockResolvedValue(mockPurchaseOrder());

      const { req, res, next } = mockReqResNext({}, { id: 'po-uuid-1' });
      await controller.purchaseOrderPdf(req, res, next);

      expect(prisma.purchaseOrder.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'po-uuid-1' } }),
      );
      expect(puppeteer.launch).toHaveBeenCalled();
      expect(page.setContent).toHaveBeenCalled();
      expect(page.pdf).toHaveBeenCalledWith(
        expect.objectContaining({ format: 'A4', printBackground: true }),
      );
      expect(browser.close).toHaveBeenCalled();
      expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/pdf');
      expect(res.setHeader).toHaveBeenCalledWith(
        'Content-Disposition',
        expect.stringContaining('attachment; filename='),
      );
      expect(res.send).toHaveBeenCalledWith(pdfBuffer);
      expect(next).not.toHaveBeenCalled();
    });

    it('returns 404 when purchase order is not found', async () => {
      prisma.purchaseOrder.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: 'missing-id' });
      await controller.purchaseOrderPdf(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Purchase order not found.' });
      expect(next).not.toHaveBeenCalled();
    });

    it('calls next(err) when puppeteer fails', async () => {
      const err = new Error('PDF engine unavailable');
      prisma.purchaseOrder.findUnique.mockResolvedValue(mockPurchaseOrder());
      puppeteer.launch.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: 'po-uuid-1' });
      await controller.purchaseOrderPdf(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
      expect(res.send).not.toHaveBeenCalled();
    });

    it('converts Uint8Array PDF bytes to Buffer before sending', async () => {
      const uint8 = new Uint8Array([37, 80, 68, 70, 45]); // %PDF-
      setupPuppeteerMock(uint8);
      prisma.purchaseOrder.findUnique.mockResolvedValue(mockPurchaseOrder());

      const { req, res, next } = mockReqResNext({}, { id: 'po-uuid-1' });
      await controller.purchaseOrderPdf(req, res, next);

      const sentPayload = res.send.mock.calls[0][0];
      expect(Buffer.isBuffer(sentPayload)).toBe(true);
      expect(sentPayload.toString('utf8')).toContain('%PDF-');
      expect(next).not.toHaveBeenCalled();
    });
  });
});
