const pool = require('../config/database');
const XLSX = require('xlsx');
const { createObjectCsvStringifier } = require('csv-writer');
const QRCode = require('qrcode');

// GET /api/export/materials/csv
exports.materialsCSV = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT m.name, m.sku, m.barcode, c.name as category, s.name as supplier,
              w.name as warehouse, m.quantity, m.unit, m.unit_price, m.minimum_stock,
              m.warehouse_location, m.created_at
       FROM materials m
       LEFT JOIN categories c ON m.category_id = c.id
       LEFT JOIN suppliers s ON m.supplier_id = s.id
       LEFT JOIN warehouses w ON m.warehouse_id = w.id
       WHERE m.is_active = true
       ORDER BY m.name`
    );

    const csvStringifier = createObjectCsvStringifier({
      header: [
        { id: 'name', title: 'Name' },
        { id: 'sku', title: 'SKU' },
        { id: 'barcode', title: 'Barcode' },
        { id: 'category', title: 'Category' },
        { id: 'supplier', title: 'Supplier' },
        { id: 'warehouse', title: 'Warehouse' },
        { id: 'quantity', title: 'Quantity' },
        { id: 'unit', title: 'Unit' },
        { id: 'unit_price', title: 'Unit Price' },
        { id: 'minimum_stock', title: 'Min Stock' },
        { id: 'warehouse_location', title: 'Location' },
        { id: 'created_at', title: 'Created At' }
      ]
    });

    const csv = csvStringifier.getHeaderString() + csvStringifier.stringifyRecords(result.rows);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=materials.csv');
    res.send(csv);
  } catch (err) {
    next(err);
  }
};

// GET /api/export/materials/excel
exports.materialsExcel = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT m.name as "Name", m.sku as "SKU", m.barcode as "Barcode",
              c.name as "Category", s.name as "Supplier", w.name as "Warehouse",
              m.quantity as "Quantity", m.unit as "Unit", m.unit_price as "Unit Price",
              m.minimum_stock as "Min Stock", m.warehouse_location as "Location"
       FROM materials m
       LEFT JOIN categories c ON m.category_id = c.id
       LEFT JOIN suppliers s ON m.supplier_id = s.id
       LEFT JOIN warehouses w ON m.warehouse_id = w.id
       WHERE m.is_active = true
       ORDER BY m.name`
    );

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(result.rows);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Materials');

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=materials.xlsx');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
};

// GET /api/export/transactions/csv
exports.transactionsCSV = async (req, res, next) => {
  try {
    const { date_from, date_to, type } = req.query;
    const params = [];
    const conditions = [];
    let paramIndex = 1;

    if (type) {
      conditions.push(`t.type = $${paramIndex}`);
      params.push(type);
      paramIndex++;
    }
    if (date_from) {
      conditions.push(`t.created_at >= $${paramIndex}`);
      params.push(date_from);
      paramIndex++;
    }
    if (date_to) {
      conditions.push(`t.created_at <= $${paramIndex}`);
      params.push(date_to);
      paramIndex++;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await pool.query(
      `SELECT t.reference_number, t.type, m.name as material, m.sku,
              t.quantity, t.previous_quantity, t.new_quantity, t.unit_price,
              t.total_price, t.notes, u.username as performed_by, t.created_at
       FROM transactions t
       LEFT JOIN materials m ON t.material_id = m.id
       LEFT JOIN users u ON t.performed_by = u.id
       ${where}
       ORDER BY t.created_at DESC`,
      params
    );

    const csvStringifier = createObjectCsvStringifier({
      header: [
        { id: 'reference_number', title: 'Reference' },
        { id: 'type', title: 'Type' },
        { id: 'material', title: 'Material' },
        { id: 'sku', title: 'SKU' },
        { id: 'quantity', title: 'Quantity' },
        { id: 'previous_quantity', title: 'Previous Qty' },
        { id: 'new_quantity', title: 'New Qty' },
        { id: 'unit_price', title: 'Unit Price' },
        { id: 'total_price', title: 'Total Price' },
        { id: 'notes', title: 'Notes' },
        { id: 'performed_by', title: 'Performed By' },
        { id: 'created_at', title: 'Date' }
      ]
    });

    const csv = csvStringifier.getHeaderString() + csvStringifier.stringifyRecords(result.rows);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=transactions.csv');
    res.send(csv);
  } catch (err) {
    next(err);
  }
};

// GET /api/export/qrcode/:materialId
exports.generateQRCode = async (req, res, next) => {
  try {
    const result = await pool.query('SELECT id, name, sku, barcode FROM materials WHERE id = $1', [req.params.materialId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Material not found.' });
    }

    const material = result.rows[0];
    const qrData = JSON.stringify({
      id: material.id,
      name: material.name,
      sku: material.sku,
      barcode: material.barcode
    });

    const qrImage = await QRCode.toDataURL(qrData, { width: 300, margin: 2 });
    res.json({ qr_code: qrImage, material });
  } catch (err) {
    next(err);
  }
};
