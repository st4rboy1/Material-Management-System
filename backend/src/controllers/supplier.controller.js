const pool = require('../config/database');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');

// GET /api/suppliers
exports.getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search, is_active } = req.query;
    const offset = (page - 1) * limit;
    const params = [];
    const conditions = [];
    let paramIndex = 1;

    if (is_active !== 'false') {
      conditions.push('s.is_active = true');
    }
    if (search) {
      conditions.push(`(s.name ILIKE $${paramIndex} OR s.code ILIKE $${paramIndex} OR s.contact_person ILIKE $${paramIndex})`);
      params.push(`%${search}%`);
      paramIndex++;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await pool.query(`SELECT COUNT(*) FROM suppliers s ${where}`, params);
    const total = parseInt(countRes.rows[0].count);

    const result = await pool.query(
      `SELECT s.*,
        (SELECT COUNT(*) FROM materials WHERE supplier_id = s.id AND is_active = true) as material_count
       FROM suppliers s ${where}
       ORDER BY s.name
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, parseInt(limit), offset]
    );

    res.json(formatPaginationResponse(result.rows, total, parseInt(page), parseInt(limit)));
  } catch (err) {
    next(err);
  }
};

// GET /api/suppliers/:id
exports.getById = async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM suppliers WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Supplier not found.' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

// POST /api/suppliers
exports.create = async (req, res, next) => {
  try {
    const { name, code, contact_person, email, phone, address, city, state, country,
            website, tax_id, payment_terms, rating, notes } = req.body;

    const result = await pool.query(
      `INSERT INTO suppliers (name, code, contact_person, email, phone, address, city, state, country,
        website, tax_id, payment_terms, rating, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [name, code, contact_person, email, phone, address, city, state, country || 'USA',
       website, tax_id, payment_terms, rating, notes]
    );

    await auditLog(req.user.id, 'CREATE', 'supplier', result.rows[0].id, null, result.rows[0], req);
    res.status(201).json({ message: 'Supplier created.', supplier: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

// PUT /api/suppliers/:id
exports.update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await pool.query('SELECT * FROM suppliers WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Supplier not found.' });
    }

    const fields = ['name', 'code', 'contact_person', 'email', 'phone', 'address', 'city',
      'state', 'country', 'website', 'tax_id', 'payment_terms', 'rating', 'notes', 'is_active'];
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
      `UPDATE suppliers SET ${updates.join(', ')} WHERE id = $${paramIdx} RETURNING *`,
      values
    );

    await auditLog(req.user.id, 'UPDATE', 'supplier', id, existing.rows[0], result.rows[0], req);
    res.json({ message: 'Supplier updated.', supplier: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/suppliers/:id
exports.delete = async (req, res, next) => {
  try {
    const { id } = req.params;

    const matCount = await pool.query(
      'SELECT COUNT(*) FROM materials WHERE supplier_id = $1 AND is_active = true', [id]
    );
    if (parseInt(matCount.rows[0].count) > 0) {
      return res.status(400).json({ error: 'Cannot delete supplier with active materials.' });
    }

    const result = await pool.query(
      'UPDATE suppliers SET is_active = false WHERE id = $1 RETURNING id', [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Supplier not found.' });
    }

    await auditLog(req.user.id, 'DELETE', 'supplier', id, null, null, req);
    res.json({ message: 'Supplier deleted.' });
  } catch (err) {
    next(err);
  }
};
