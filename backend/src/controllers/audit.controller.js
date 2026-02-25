const prisma = require('../config/prisma');
const { formatPaginationResponse } = require('../utils/pagination');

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
      ip_address: a.ipAddress, user_agent: a.userAgent,
      created_at: a.createdAt,
      username: a.user ? a.user.username : null,
      user_name: a.user ? a.user.firstName + ' ' + a.user.lastName : null,
    }));

    res.json(formatPaginationResponse(rows, total, pg, lim));
  } catch (err) { next(err); }
};
