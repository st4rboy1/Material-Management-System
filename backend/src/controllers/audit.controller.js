const pool = require('../config/database');
const { formatPaginationResponse } = require('../utils/pagination');

// GET /api/audit
exports.getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 50, user_id, action, entity_type, date_from, date_to } = req.query;
    const offset = (page - 1) * limit;
    const params = [];
    const conditions = [];
    let paramIndex = 1;

    if (user_id) {
      conditions.push(`a.user_id = $${paramIndex}`);
      params.push(user_id);
      paramIndex++;
    }
    if (action) {
      conditions.push(`a.action = $${paramIndex}`);
      params.push(action);
      paramIndex++;
    }
    if (entity_type) {
      conditions.push(`a.entity_type = $${paramIndex}`);
      params.push(entity_type);
      paramIndex++;
    }
    if (date_from) {
      conditions.push(`a.created_at >= $${paramIndex}`);
      params.push(date_from);
      paramIndex++;
    }
    if (date_to) {
      conditions.push(`a.created_at <= $${paramIndex}`);
      params.push(date_to);
      paramIndex++;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await pool.query(`SELECT COUNT(*) FROM audit_logs a ${where}`, params);
    const total = parseInt(countRes.rows[0].count);

    const result = await pool.query(
      `SELECT a.*, u.username, u.first_name || ' ' || u.last_name as user_name
       FROM audit_logs a
       LEFT JOIN users u ON a.user_id = u.id
       ${where}
       ORDER BY a.created_at DESC
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, parseInt(limit), offset]
    );

    res.json(formatPaginationResponse(result.rows, total, parseInt(page), parseInt(limit)));
  } catch (err) {
    next(err);
  }
};
