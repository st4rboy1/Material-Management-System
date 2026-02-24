const pool = require('../config/database');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');
const { sendLowStockAlert } = require('../utils/email');

// GET /api/materials
exports.getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search, category_id, supplier_id, warehouse_id,
            low_stock, sort_by = 'created_at', sort_order = 'desc' } = req.query;
    const offset = (page - 1) * limit;
    const params = [];
    const conditions = ['m.is_active = true'];
    let paramIndex = 1;

    if (search) {
      conditions.push(`(m.name ILIKE $${paramIndex} OR m.sku ILIKE $${paramIndex} OR m.barcode ILIKE $${paramIndex})`);
      params.push(`%${search}%`);
      paramIndex++;
    }
    if (category_id) {
      conditions.push(`m.category_id = $${paramIndex}`);
      params.push(parseInt(category_id));
      paramIndex++;
    }
    if (supplier_id) {
      conditions.push(`m.supplier_id = $${paramIndex}`);
      params.push(parseInt(supplier_id));
      paramIndex++;
    }
    if (warehouse_id) {
      conditions.push(`m.warehouse_id = $${paramIndex}`);
      params.push(parseInt(warehouse_id));
      paramIndex++;
    }
    if (low_stock === 'true') {
      conditions.push(`m.quantity <= m.minimum_stock`);
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const allowedSort = ['name', 'sku', 'quantity', 'unit_price', 'created_at', 'updated_at'];
    const orderField = allowedSort.includes(sort_by) ? `m.${sort_by}` : 'm.created_at';
    const orderDir = sort_order === 'asc' ? 'ASC' : 'DESC';

    const countRes = await pool.query(
      `SELECT COUNT(*) FROM materials m ${where}`, params
    );
    const total = parseInt(countRes.rows[0].count);

    const result = await pool.query(
      `SELECT m.*, c.name as category_name, s.name as supplier_name, w.name as warehouse_name,
              CASE WHEN m.quantity <= m.minimum_stock THEN true ELSE false END as is_low_stock
       FROM materials m
       LEFT JOIN categories c ON m.category_id = c.id
       LEFT JOIN suppliers s ON m.supplier_id = s.id
       LEFT JOIN warehouses w ON m.warehouse_id = w.id
       ${where}
       ORDER BY ${orderField} ${orderDir}
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, parseInt(limit), offset]
    );

    res.json(formatPaginationResponse(result.rows, total, parseInt(page), parseInt(limit)));
  } catch (err) {
    next(err);
  }
};

// GET /api/materials/:id
exports.getById = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT m.*, c.name as category_name, s.name as supplier_name, w.name as warehouse_name,
              CASE WHEN m.quantity <= m.minimum_stock THEN true ELSE false END as is_low_stock
       FROM materials m
       LEFT JOIN categories c ON m.category_id = c.id
       LEFT JOIN suppliers s ON m.supplier_id = s.id
       LEFT JOIN warehouses w ON m.warehouse_id = w.id
       WHERE m.id = $1`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Material not found.' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

// POST /api/materials
exports.create = async (req, res, next) => {
  try {
    const { name, description, sku, barcode, category_id, supplier_id, warehouse_id,
            quantity, unit, unit_price, minimum_stock, maximum_stock, reorder_point,
            warehouse_location, image_url } = req.body;

    const result = await pool.query(
      `INSERT INTO materials (name, description, sku, barcode, category_id, supplier_id, warehouse_id,
        quantity, unit, unit_price, minimum_stock, maximum_stock, reorder_point, warehouse_location, image_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       RETURNING *`,
      [name, description, sku, barcode, category_id, supplier_id, warehouse_id,
       quantity || 0, unit, unit_price || 0, minimum_stock || 0, maximum_stock,
       reorder_point, warehouse_location, image_url]
    );

    await auditLog(req.user.id, 'CREATE', 'material', result.rows[0].id, null, result.rows[0], req);

    res.status(201).json({ message: 'Material created.', material: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

// PUT /api/materials/:id
exports.update = async (req, res, next) => {
  try {
    const { id } = req.params;

    const existing = await pool.query('SELECT * FROM materials WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Material not found.' });
    }

    const fields = ['name', 'description', 'sku', 'barcode', 'category_id', 'supplier_id',
      'warehouse_id', 'quantity', 'unit', 'unit_price', 'minimum_stock', 'maximum_stock',
      'reorder_point', 'warehouse_location', 'image_url'];

    const updates = [];
    const values = [];
    let paramIdx = 1;

    for (const field of fields) {
      if (req.body[field] !== undefined) {
        updates.push(`${field} = $${paramIdx}`);
        values.push(req.body[field]);
        paramIdx++;
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update.' });
    }

    values.push(id);
    const result = await pool.query(
      `UPDATE materials SET ${updates.join(', ')} WHERE id = $${paramIdx} RETURNING *`,
      values
    );

    await auditLog(req.user.id, 'UPDATE', 'material', id, existing.rows[0], result.rows[0], req);

    // Check low stock after update
    const mat = result.rows[0];
    if (mat.quantity <= mat.minimum_stock) {
      sendLowStockAlert([mat]).catch(console.error);
    }

    res.json({ message: 'Material updated.', material: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/materials/:id
exports.delete = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'UPDATE materials SET is_active = false WHERE id = $1 RETURNING id', [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Material not found.' });
    }

    await auditLog(req.user.id, 'DELETE', 'material', id, null, null, req);

    res.json({ message: 'Material deleted.' });
  } catch (err) {
    next(err);
  }
};

// GET /api/materials/low-stock
exports.getLowStock = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT m.*, c.name as category_name, s.name as supplier_name, w.name as warehouse_name
       FROM materials m
       LEFT JOIN categories c ON m.category_id = c.id
       LEFT JOIN suppliers s ON m.supplier_id = s.id
       LEFT JOIN warehouses w ON m.warehouse_id = w.id
       WHERE m.is_active = true AND m.quantity <= m.minimum_stock
       ORDER BY (m.quantity / NULLIF(m.minimum_stock, 0)) ASC`
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

// GET /api/materials/barcode/:barcode
exports.getByBarcode = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT m.*, c.name as category_name, s.name as supplier_name
       FROM materials m
       LEFT JOIN categories c ON m.category_id = c.id
       LEFT JOIN suppliers s ON m.supplier_id = s.id
       WHERE m.barcode = $1`,
      [req.params.barcode]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Material not found for this barcode.' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};
