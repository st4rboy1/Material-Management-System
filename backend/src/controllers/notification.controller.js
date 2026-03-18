const prisma = require('../config/prisma');
const { formatPaginationResponse } = require('../utils/pagination');

// GET /api/notifications
exports.getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, unread_only } = req.query;
    const pg = parseInt(page);
    const lim = Math.min(parseInt(limit), 50);
    const where = { userId: req.user.id };
    if (unread_only === 'true') where.isRead = false;

    const [total, notifications] = await Promise.all([
      prisma.notification.count({ where }),
      prisma.notification.findMany({
        where,
        orderBy: [{ isRead: 'asc' }, { createdAt: 'desc' }],
        skip: (pg - 1) * lim,
        take: lim,
      }),
    ]);

    const rows = notifications.map((n) => ({
      id: n.id,
      title: n.title,
      message: n.message,
      type: n.type,
      is_read: n.isRead,
      link: n.link,
      created_at: n.createdAt,
    }));
    res.json(formatPaginationResponse(rows, total, pg, lim));
  } catch (err) {
    next(err);
  }
};

// GET /api/notifications/unread-count
exports.getUnreadCount = async (req, res, next) => {
  try {
    const count = await prisma.notification.count({
      where: { userId: req.user.id, isRead: false },
    });
    res.json({ count });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/notifications/mark-all-read  (must be before /:id)
exports.markAllRead = async (req, res, next) => {
  try {
    const { count } = await prisma.notification.updateMany({
      where: { userId: req.user.id, isRead: false },
      data: { isRead: true },
    });
    res.json({ message: `${count} notifications marked as read.`, count });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/notifications/:id/read
exports.markRead = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const n = await prisma.notification.findUnique({ where: { id } });
    if (!n || n.userId !== req.user.id) return res.status(404).json({ error: 'Not found.' });
    await prisma.notification.update({ where: { id }, data: { isRead: true } });
    res.json({ message: 'Marked as read.' });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/notifications/:id
exports.deleteOne = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const n = await prisma.notification.findUnique({ where: { id } });
    if (!n || n.userId !== req.user.id) return res.status(404).json({ error: 'Not found.' });
    await prisma.notification.delete({ where: { id } });
    res.json({ message: 'Deleted.' });
  } catch (err) {
    next(err);
  }
};
