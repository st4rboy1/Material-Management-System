const prisma = require('../config/prisma');
const { formatPaginationResponse } = require('../utils/pagination');
const buildAuditDetails = require('../utils/buildAuditDetails');

function getReadableDetails(entry) {
  const rebuilt = buildAuditDetails(
    entry.action,
    entry.entityType,
    entry.oldValues,
    entry.newValues,
  );
  return rebuilt || entry.details;
}

// GET /api/audit
exports.getAll = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 50,
      user_id,
      action,
      entity_type,
      date_from,
      date_to,
      search,
    } = req.query;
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
      if (date_to) where.createdAt.lte = new Date(date_to);
    }
    if (search) {
      where.OR = [
        { user: { firstName: { contains: search, mode: 'insensitive' } } },
        { user: { lastName: { contains: search, mode: 'insensitive' } } },
        { entityType: { contains: search, mode: 'insensitive' } },
        { entityId: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [total, logs] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        select: {
          id: true,
          userId: true,
          action: true,
          entityType: true,
          entityId: true,
          details: true,
          oldValues: true,
          newValues: true,
          ipAddress: true,
          createdAt: true,
          user: {
            select: {
              username: true,
              firstName: true,
              lastName: true,
              role: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: lim,
      }),
    ]);

    const rows = logs.map((a) => ({
      id: Number(a.id),
      user_id: a.userId,
      action: a.action,
      entity_type: a.entityType,
      entity_id: a.entityId,
      details: getReadableDetails(a),
      ip_address: a.ipAddress,
      created_at: a.createdAt,
      username: a.user ? a.user.username : null,
      user_name: a.user ? a.user.firstName + ' ' + a.user.lastName : null,
      user_role: a.user?.role?.name || null,
    }));

    res.json(formatPaginationResponse(rows, total, pg, lim));
  } catch (err) {
    next(err);
  }
};

// GET /api/audit/recent  — accessible to all authenticated users (used by notification bell)
exports.getRecent = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 15, 30);
    const logs = await prisma.auditLog.findMany({
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        details: true,
        oldValues: true,
        newValues: true,
        createdAt: true,
        user: {
          select: {
            firstName: true,
            lastName: true,
            role: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    const rows = logs.map((a) => ({
      id: Number(a.id),
      action: a.action,
      entity_type: a.entityType,
      entity_id: a.entityId,
      details: getReadableDetails(a),
      created_at: a.createdAt,
      user_name: a.user ? a.user.firstName + ' ' + a.user.lastName : null,
      user_role: a.user?.role?.name || null,
    }));
    res.json(rows);
  } catch (err) {
    next(err);
  }
};
