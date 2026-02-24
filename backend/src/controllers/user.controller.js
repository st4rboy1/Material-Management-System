const pool = require('../config/database');
const bcrypt = require('bcryptjs');
const auditLog = require('../utils/auditLog');
const { formatPaginationResponse } = require('../utils/pagination');

// GET /api/users
exports.getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search, role, is_active } = req.query;
    const offset = (page - 1) * limit;
    const params = [];
    const conditions = [];
    let paramIndex = 1;

    if (search) {
      conditions.push(`(u.username ILIKE $${paramIndex} OR u.email ILIKE $${paramIndex} OR u.first_name ILIKE $${paramIndex} OR u.last_name ILIKE $${paramIndex})`);
      params.push(`%${search}%`);
      paramIndex++;
    }
    if (role) {
      conditions.push(`r.name = $${paramIndex}`);
      params.push(role);
      paramIndex++;
    }
    if (is_active !== undefined) {
      conditions.push(`u.is_active = $${paramIndex}`);
      params.push(is_active === 'true');
      paramIndex++;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await pool.query(`SELECT COUNT(*) FROM users u JOIN roles r ON u.role_id = r.id ${where}`, params);
    const total = parseInt(countRes.rows[0].count);

    const result = await pool.query(
      `SELECT u.id, u.username, u.email, u.first_name, u.last_name, u.is_active,
              u.last_login, u.created_at, r.name as role, r.id as role_id
       FROM users u
       JOIN roles r ON u.role_id = r.id
       ${where}
       ORDER BY u.created_at DESC
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, limit, offset]
    );

    res.json(formatPaginationResponse(result.rows, total, parseInt(page), parseInt(limit)));
  } catch (err) {
    next(err);
  }
};

// GET /api/users/:id
exports.getById = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.username, u.email, u.first_name, u.last_name, u.is_active,
              u.last_login, u.created_at, u.updated_at, r.name as role, r.id as role_id
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.id = $1`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

// PUT /api/users/:id
exports.update = async (req, res, next) => {
  try {
    const { first_name, last_name, role_id, is_active } = req.body;
    const { id } = req.params;

    const existing = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const result = await pool.query(
      `UPDATE users SET
        first_name = COALESCE($1, first_name),
        last_name = COALESCE($2, last_name),
        role_id = COALESCE($3, role_id),
        is_active = COALESCE($4, is_active)
       WHERE id = $5
       RETURNING id, username, email, first_name, last_name, is_active, role_id`,
      [first_name, last_name, role_id, is_active, id]
    );

    await auditLog(req.user.id, 'UPDATE', 'user', id, existing.rows[0], result.rows[0], req);

    res.json({ message: 'User updated.', user: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/users/:id
exports.delete = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (id === req.user.id) {
      return res.status(400).json({ error: 'Cannot delete your own account.' });
    }

    const result = await pool.query('UPDATE users SET is_active = false WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    await auditLog(req.user.id, 'DEACTIVATE', 'user', id, null, null, req);

    res.json({ message: 'User deactivated.' });
  } catch (err) {
    next(err);
  }
};

// GET /api/users/roles
exports.getRoles = async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM roles ORDER BY id');
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};
