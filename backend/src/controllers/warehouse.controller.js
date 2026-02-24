const pool = require('../config/database');
const auditLog = require('../utils/auditLog');

// GET /api/warehouses
exports.getAll = async (req, res, next) => {
  try {
    const { search, is_active } = req.query;
    const params = [];
    const conditions = [];
    let paramIndex = 1;

    if (is_active !== 'false') {
      conditions.push('w.is_active = true');
    }
    if (search) {
      conditions.push(`(w.name ILIKE $${paramIndex} OR w.code ILIKE $${paramIndex})`);
      params.push(`%${search}%`);
      paramIndex++;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await pool.query(
      `SELECT w.*,
        mgr.first_name || ' ' || mgr.last_name as manager_name,
        (SELECT COUNT(*) FROM materials WHERE warehouse_id = w.id AND is_active = true) as material_count,
        (SELECT COALESCE(SUM(quantity), 0) FROM materials WHERE warehouse_id = w.id AND is_active = true) as total_stock
       FROM warehouses w
       LEFT JOIN users mgr ON w.manager_id = mgr.id
       ${where}
       ORDER BY w.name`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

// GET /api/warehouses/:id
exports.getById = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT w.*, mgr.first_name || ' ' || mgr.last_name as manager_name
       FROM warehouses w
       LEFT JOIN users mgr ON w.manager_id = mgr.id
       WHERE w.id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Warehouse not found.' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

// POST /api/warehouses
exports.create = async (req, res, next) => {
  try {
    const { name, code, address, city, state, country, capacity, manager_id } = req.body;
    const result = await pool.query(
      `INSERT INTO warehouses (name, code, address, city, state, country, capacity, manager_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [name, code, address, city, state, country || 'USA', capacity, manager_id]
    );
    await auditLog(req.user.id, 'CREATE', 'warehouse', result.rows[0].id, null, result.rows[0], req);
    res.status(201).json({ message: 'Warehouse created.', warehouse: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

// PUT /api/warehouses/:id
exports.update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await pool.query('SELECT * FROM warehouses WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Warehouse not found.' });
    }

    const fields = ['name', 'code', 'address', 'city', 'state', 'country', 'capacity', 'manager_id', 'is_active'];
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
      `UPDATE warehouses SET ${updates.join(', ')} WHERE id = $${paramIdx} RETURNING *`,
      values
    );

    await auditLog(req.user.id, 'UPDATE', 'warehouse', id, existing.rows[0], result.rows[0], req);
    res.json({ message: 'Warehouse updated.', warehouse: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/warehouses/:id
exports.delete = async (req, res, next) => {
  try {
    const { id } = req.params;
    const matCount = await pool.query(
      'SELECT COUNT(*) FROM materials WHERE warehouse_id = $1 AND is_active = true', [id]
    );
    if (parseInt(matCount.rows[0].count) > 0) {
      return res.status(400).json({ error: 'Cannot delete warehouse with active materials.' });
    }

    const result = await pool.query(
      'UPDATE warehouses SET is_active = false WHERE id = $1 RETURNING id', [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Warehouse not found.' });
    }

    await auditLog(req.user.id, 'DELETE', 'warehouse', id, null, null, req);
    res.json({ message: 'Warehouse deleted.' });
  } catch (err) {
    next(err);
  }
};
