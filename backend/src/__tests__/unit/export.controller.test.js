'use strict';

jest.mock('../../config/prisma');
jest.mock('exceljs');
jest.mock('qrcode');

const prisma = require('../../config/prisma');
const ExcelJS = require('exceljs');
const QRCode = require('qrcode');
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
});
