const prisma = require('../config/prisma');
const XLSX = require('xlsx');
const { createObjectCsvStringifier } = require('csv-writer');
const QRCode = require('qrcode');

// GET /api/export/materials/csv
exports.materialsCSV = async (req, res, next) => {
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
      name: m.name, sku: m.sku, barcode: m.barcode,
      category: m.category ? m.category.name : '',
      supplier: m.supplier ? m.supplier.name : '',
      warehouse: m.warehouse ? m.warehouse.name : '',
      quantity: m.quantity, unit: m.unit, unit_price: m.unitPrice,
      minimum_stock: m.minimumStock, warehouse_location: m.warehouseLocation,
      created_at: m.createdAt,
    }));

    const csvStringifier = createObjectCsvStringifier({
      header: [
        { id: 'name', title: 'Name' }, { id: 'sku', title: 'SKU' },
        { id: 'barcode', title: 'Barcode' }, { id: 'category', title: 'Category' },
        { id: 'supplier', title: 'Supplier' }, { id: 'warehouse', title: 'Warehouse' },
        { id: 'quantity', title: 'Quantity' }, { id: 'unit', title: 'Unit' },
        { id: 'unit_price', title: 'Unit Price' }, { id: 'minimum_stock', title: 'Min Stock' },
        { id: 'warehouse_location', title: 'Location' }, { id: 'created_at', title: 'Created At' },
      ],
    });

    const csv = csvStringifier.getHeaderString() + csvStringifier.stringifyRecords(rows);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=materials.csv');
    res.send(csv);
  } catch (err) { next(err); }
};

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

// GET /api/export/transactions/csv
exports.transactionsCSV = async (req, res, next) => {
  try {
    const { date_from, date_to, type } = req.query;
    const where = {};
    if (type) where.type = type;
    if (date_from || date_to) {
      where.createdAt = {};
      if (date_from) where.createdAt.gte = new Date(date_from);
      if (date_to)   where.createdAt.lte = new Date(date_to);
    }

    const transactions = await prisma.transaction.findMany({
      where,
      include: {
        material: { select: { name: true, sku: true } },
        performer: { select: { username: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const rows = transactions.map(t => ({
      reference_number: t.referenceNumber, type: t.type,
      material: t.material ? t.material.name : '',
      sku: t.material ? t.material.sku : '',
      quantity: t.quantity, previous_quantity: t.previousQuantity,
      new_quantity: t.newQuantity, unit_price: t.unitPrice,
      total_price: t.totalPrice, notes: t.notes,
      performed_by: t.performer ? t.performer.username : '',
      created_at: t.createdAt,
    }));

    const csvStringifier = createObjectCsvStringifier({
      header: [
        { id: 'reference_number', title: 'Reference' }, { id: 'type', title: 'Type' },
        { id: 'material', title: 'Material' }, { id: 'sku', title: 'SKU' },
        { id: 'quantity', title: 'Quantity' }, { id: 'previous_quantity', title: 'Previous Qty' },
        { id: 'new_quantity', title: 'New Qty' }, { id: 'unit_price', title: 'Unit Price' },
        { id: 'total_price', title: 'Total Price' }, { id: 'notes', title: 'Notes' },
        { id: 'performed_by', title: 'Performed By' }, { id: 'created_at', title: 'Date' },
      ],
    });

    const csv = csvStringifier.getHeaderString() + csvStringifier.stringifyRecords(rows);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=transactions.csv');
    res.send(csv);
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
