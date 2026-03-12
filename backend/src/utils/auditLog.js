const prisma = require('../config/prisma');
const buildAuditDetails = require('./buildAuditDetails');

const auditLog = async (userId, action, entityType, entityId, oldValues, newValues, req) => {
  try {
    const raw = req
      ? (req.headers['x-forwarded-for']?.split(',')[0].trim() || req.ip || req.socket?.remoteAddress)
      : null;
    // Normalize IPv6 loopback (::1) and IPv4-mapped loopback (::ffff:127.0.0.1) to 127.0.0.1
    const ipAddress = raw === '::1' || raw === '::ffff:127.0.0.1' ? '127.0.0.1' : (raw || null);
    const userAgent = req ? req.get('User-Agent') : null;
    // Pre-compute the human-readable summary so list queries never need to load oldValues/newValues
    const details = buildAuditDetails(action, entityType, oldValues, newValues);

    await prisma.auditLog.create({
      data: {
        userId,
        action,
        entityType,
        entityId: entityId ? String(entityId) : null,
        details,
        oldValues: oldValues || undefined,
        newValues: newValues || undefined,
        ipAddress,
        userAgent,
      },
    });
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
};

module.exports = auditLog;
