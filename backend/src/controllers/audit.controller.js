const prisma = require('../config/prisma');
const { formatPaginationResponse } = require('../utils/pagination');

const SKIP = new Set(['id','created_at','updated_at','createdAt','updatedAt','password','password_hash','passwordHash','is_active','isActive']);

function buildDetails(action, entityType, oldValues, newValues) {
  const vals = newValues || oldValues;
  // Extract a human-readable label from the values
  const label = vals?.name || vals?.order_number || vals?.reference_number ||
    vals?.username || vals?.sku || vals?.code || null;

  if (!vals && !label) return null;

  if (action === 'LOGIN') return label ? `Login: ${label}` : null;

  if (action === 'CREATE') return label ? `Created "${label}"` : `New ${entityType} created`;

  if (action === 'DELETE') return label ? `Deleted "${label}"` : `${entityType} deleted`;

  if (['APPROVE','REJECT','RECEIVE','CANCEL'].includes(action)) {
    return label ? `${action.charAt(0)+action.slice(1).toLowerCase()} order "${label}"` : null;
  }

  if (action === 'UPDATE' && oldValues && newValues) {
    const changes = [];
    for (const key of Object.keys(newValues)) {
      if (SKIP.has(key)) continue;
      const o = JSON.stringify(oldValues[key]);
      const n = JSON.stringify(newValues[key]);
      if (o !== n) changes.push(`${key}: ${oldValues[key]} → ${newValues[key]}`);
    }
    if (!changes.length) return 'No fields changed';
    const preview = changes.slice(0, 3).join(' | ');
    return changes.length > 3 ? `${preview} (+${changes.length - 3} more)` : preview;
  }

  return label || null;
}

// GET /api/audit
exports.getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 50, user_id, action, entity_type, date_from, date_to } = req.query;
    const pg = parseInt(page);
    const lim = parseInt(limit);
    const skip = (pg - 1) * lim;

    const where = {};
    if (user_id) where.userId = user_id;
    if (action) where.action = action;
    if (entity_type) where.entityType = entity_type;
    if (date_from || date_to) {
      where.createdAt = {};
      if (date_from) where.createdAt.gte = new Date(date_from);
      if (date_to)   where.createdAt.lte = new Date(date_to);
    }

    const [total, logs] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        include: {
          user: { select: { username: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: lim,
      }),
    ]);

    const rows = logs.map(a => ({
      id: Number(a.id),
      user_id: a.userId, action: a.action,
      entity_type: a.entityType, entity_id: a.entityId,
      old_values: a.oldValues, new_values: a.newValues,
      details: buildDetails(a.action, a.entityType, a.oldValues, a.newValues),
      ip_address: a.ipAddress, user_agent: a.userAgent,
      created_at: a.createdAt,
      username: a.user ? a.user.username : null,
      user_name: a.user ? a.user.firstName + ' ' + a.user.lastName : null,
    }));

    res.json(formatPaginationResponse(rows, total, pg, lim));
  } catch (err) { next(err); }
};

// GET /api/audit/recent  — accessible to all authenticated users (used by notification bell)
exports.getRecent = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 15, 30);
    const logs = await prisma.auditLog.findMany({
      include: { user: { select: { firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    const rows = logs.map(a => ({
      id:          Number(a.id),
      action:      a.action,
      entity_type: a.entityType,
      entity_id:   a.entityId,
      details:     buildDetails(a.action, a.entityType, a.oldValues, a.newValues),
      created_at:  a.createdAt,
      user_name:   a.user ? a.user.firstName + ' ' + a.user.lastName : null,
    }));
    res.json(rows);
  } catch (err) { next(err); }
};
