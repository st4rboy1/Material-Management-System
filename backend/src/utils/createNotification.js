const prisma = require('../config/prisma');

/**
 * Create a single notification for one user.
 * Fire-and-forget safe — errors are logged, never thrown.
 */
async function createNotification(userId, { title, message, type = 'info', link = null }) {
  if (!userId) return;
  try {
    await prisma.notification.create({ data: { userId, title, message, type, link } });
  } catch (err) {
    console.error('[createNotification]', err.message);
  }
}

/**
 * Create notifications for every active admin and manager.
 */
async function notifyAdminsAndManagers({ title, message, type = 'info', link = null }) {
  try {
    const users = await prisma.user.findMany({
      where: { role: { name: { in: ['admin', 'manager'] } }, isActive: true },
      select: { id: true },
    });
    if (!users.length) return;
    await prisma.notification.createMany({
      data: users.map((u) => ({ userId: u.id, title, message, type, link })),
    });
  } catch (err) {
    console.error('[notifyAdminsAndManagers]', err.message);
  }
}

module.exports = { createNotification, notifyAdminsAndManagers };
