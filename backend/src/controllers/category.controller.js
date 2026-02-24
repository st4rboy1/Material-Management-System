const pool = require('../config/database');
const auditLog = require('../utils/auditLog');

// GET /api/categories
exports.getAll = async (req, res, next) => {
  try {
    const { search, include_inactive } = req.query;
    let query = `SELECT c.*, p.name as parent_name,
                  (SELECT COUNT(*) FROM materials WHERE category_id = c.id AND is_active = true) as material_count
                 FROM categories c
                 LEFT JOIN categories p ON c.parent_id = p.id`;
    const params = [];
    const conditions = [];

    if (include_inactive !== 'true') {
      conditions.push('c.is_active = true');
    }
    if (search) {
      conditions.push('c.name ILIKE $1');
      params.push(`%${search}%`);
    }

    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(' AND ')}`;
    }
    query += ' ORDER BY c.name';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

// GET /api/categories/:id
exports.getById = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT c.*, p.name as parent_name FROM categories c
       LEFT JOIN categories p ON c.parent_id = p.id
       WHERE c.id = $1`, [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Category not found.' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

// POST /api/categories
exports.create = async (req, res, next) => {
  try {
    const { name, description, parent_id } = req.body;
    const result = await pool.query(
      'INSERT INTO categories (name, description, parent_id) VALUES ($1, $2, $3) RETURNING *',
      [name, description, parent_id]
    );
    await auditLog(req.user.id, 'CREATE', 'category', result.rows[0].id, null, result.rows[0], req);
    res.status(201).json({ message: 'Category created.', category: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

// PUT /api/categories/:id
exports.update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description, parent_id, is_active } = req.body;

    const existing = await pool.query('SELECT * FROM categories WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    const result = await pool.query(
      `UPDATE categories SET
        name = COALESCE($1, name),
        description = COALESCE($2, description),
        parent_id = $3,
        is_active = COALESCE($4, is_active)
       WHERE id = $5 RETURNING *`,
      [name, description, parent_id, is_active, id]
    );

    await auditLog(req.user.id, 'UPDATE', 'category', id, existing.rows[0], result.rows[0], req);
    res.json({ message: 'Category updated.', category: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/categories/:id
exports.delete = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Check if category has materials
    const matCount = await pool.query(
      'SELECT COUNT(*) FROM materials WHERE category_id = $1 AND is_active = true', [id]
    );
    if (parseInt(matCount.rows[0].count) > 0) {
      return res.status(400).json({ error: 'Cannot delete category with active materials.' });
    }

    const result = await pool.query(
      'UPDATE categories SET is_active = false WHERE id = $1 RETURNING id', [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Category not found.' });
    }

    await auditLog(req.user.id, 'DELETE', 'category', id, null, null, req);
    res.json({ message: 'Category deleted.' });
  } catch (err) {
    next(err);
  }
};
