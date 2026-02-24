const pool = require('../config/database');

const auditLog = async (userId, action, entityType, entityId, oldValues, newValues, req) => {
  try {
    const ipAddress = req ? (req.ip || req.connection?.remoteAddress) : null;
    const userAgent = req ? req.get('User-Agent') : null;

    await pool.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_values, new_values, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [userId, action, entityType, String(entityId), oldValues ? JSON.stringify(oldValues) : null,
       newValues ? JSON.stringify(newValues) : null, ipAddress, userAgent]
    );
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
};

module.exports = auditLog;
