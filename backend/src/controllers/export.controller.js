const prisma = require('../config/prisma');
const XLSX = require('xlsx');
const QRCode = require('qrcode');

// GET /api/export/materials/excel
exports.materialsExcel = async (req, res, next) => {
  try {
    const materials = await prisma.material.findMany({
      where: { isActive: true },
      include: {
        category: { select: { name: true } },
        supplier: { select: { name: true } },
        warehouse: { select: { name: true } },
      },
      orderBy: { name: 'asc' },
    });

    const rows = materials.map(m => ({
      Name: m.name, SKU: m.sku, Barcode: m.barcode,
      Category: m.category ? m.category.name : '',
      Supplier: m.supplier ? m.supplier.name : '',
      Warehouse: m.warehouse ? m.warehouse.name : '',
      Quantity: Number(m.quantity), Unit: m.unit,
      'Unit Price': Number(m.unitPrice), 'Min Stock': Number(m.minimumStock),
      Location: m.warehouseLocation || '',
    }));

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Materials');

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=materials.xlsx');
    res.send(buffer);
  } catch (err) { next(err); }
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
  } catch (err) { next(err); }
};
