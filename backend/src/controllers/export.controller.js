const prisma = require('../config/prisma');
const ExcelJS = require('exceljs');
const QRCode = require('qrcode');

// GET /api/export/materials/excel
exports.materialsExcel = async (req, res, next) => {
  try {
    const materials = await prisma.material.findMany({
      where: { isActive: true },
      include: {
        category: { select: { name: true } },
        supplier: { select: { name: true } },
        stock: {
          include: { warehouse: { select: { name: true } } },
        },
      },
      orderBy: { name: 'asc' },
    });

    const rows = materials.flatMap((m) =>
      m.stock.map((s) => ({
        Name: m.name,
        SKU: m.sku,
        Barcode: m.barcode,
        Category: m.category ? m.category.name : '',
        Supplier: m.supplier ? m.supplier.name : '',
        Warehouse: s.warehouse ? s.warehouse.name : '',
        Quantity: Number(s.quantity),
        Unit: m.unit,
        'Unit Price': Number(m.unitPrice),
        'Min Stock': Number(s.minimumStock),
        Location: s.warehouseLocation || '',
      })),
    );

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Materials');

    if (rows.length > 0) {
      worksheet.columns = Object.keys(rows[0]).map((key) => ({ header: key, key }));
      rows.forEach((row) => worksheet.addRow(row));
    }

    const buffer = await workbook.xlsx.writeBuffer();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', 'attachment; filename=materials.xlsx');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
};

// GET /api/export/qrcode/:materialId
exports.generateQRCode = async (req, res, next) => {
  try {
    const material = await prisma.material.findUnique({
      where: { id: parseInt(req.params.materialId) },
      select: { id: true, name: true, sku: true, barcode: true },
    });
    if (!material) return res.status(404).json({ error: 'Material not found.' });

    const qrData = JSON.stringify(material);
    const qrImage = await QRCode.toDataURL(qrData, { width: 300, margin: 2 });
    res.json({ qr_code: qrImage, material });
  } catch (err) {
    next(err);
  }
};
