'use strict';

jest.mock('../../config/prisma');

const prisma = require('../../config/prisma');
const controller = require('../../controllers/notification.controller');

const mockReqResNext = (
  body = {},
  params = {},
  query = {},
  user = { id: 'user-1', role: { name: 'admin' } },
) => {
  const req = { body, params, query, user };
  const res = { json: jest.fn(), status: jest.fn().mockReturnThis() };
  const next = jest.fn();
  return { req, res, next };
};

const mockNotification = (overrides = {}) => ({
  id: 1,
  userId: 'user-1',
  title: 'Low Stock Alert',
  message: 'Widget is low on stock.',
  type: 'low_stock',
  isRead: false,
  link: '/materials/1',
  createdAt: new Date('2025-06-01'),
  ...overrides,
});

describe('notification.controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // getAll
  // ---------------------------------------------------------------------------
  describe('getAll', () => {
    it('returns paginated notifications for the user', async () => {
      const notif = mockNotification();
      prisma.notification.count.mockResolvedValue(1);
      prisma.notification.findMany.mockResolvedValue([notif]);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getAll(req, res, next);

      expect(prisma.notification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-1' },
        }),
      );
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({
              id: 1,
              title: 'Low Stock Alert',
              is_read: false,
            }),
          ]),
          pagination: expect.objectContaining({ total: 1, page: 1 }),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('filters by unread_only when set to "true"', async () => {
      prisma.notification.count.mockResolvedValue(0);
      prisma.notification.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext({}, {}, { unread_only: 'true' });
      await controller.getAll(req, res, next);

      expect(prisma.notification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-1', isRead: false },
        }),
      );
    });

    it('caps limit at 50', async () => {
      prisma.notification.count.mockResolvedValue(0);
      prisma.notification.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext({}, {}, { limit: '999' });
      await controller.getAll(req, res, next);

      expect(prisma.notification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 50 }),
      );
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.notification.count.mockRejectedValue(err);
      prisma.notification.findMany.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getAll(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getUnreadCount
  // ---------------------------------------------------------------------------
  describe('getUnreadCount', () => {
    it('returns unread count for user', async () => {
      prisma.notification.count.mockResolvedValue(5);

      const { req, res, next } = mockReqResNext();
      await controller.getUnreadCount(req, res, next);

      expect(prisma.notification.count).toHaveBeenCalledWith({
        where: { userId: 'user-1', isRead: false },
      });
      expect(res.json).toHaveBeenCalledWith({ count: 5 });
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.notification.count.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext();
      await controller.getUnreadCount(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // markAllRead
  // ---------------------------------------------------------------------------
  describe('markAllRead', () => {
    it('marks all unread notifications as read', async () => {
      prisma.notification.updateMany.mockResolvedValue({ count: 3 });

      const { req, res, next } = mockReqResNext();
      await controller.markAllRead(req, res, next);

      expect(prisma.notification.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', isRead: false },
        data: { isRead: true },
      });
      expect(res.json).toHaveBeenCalledWith({
        message: '3 notifications marked as read.',
        count: 3,
      });
    });

    it('returns count 0 when nothing to mark', async () => {
      prisma.notification.updateMany.mockResolvedValue({ count: 0 });

      const { req, res, next } = mockReqResNext();
      await controller.markAllRead(req, res, next);

      expect(res.json).toHaveBeenCalledWith({
        message: '0 notifications marked as read.',
        count: 0,
      });
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.notification.updateMany.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext();
      await controller.markAllRead(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // markRead
  // ---------------------------------------------------------------------------
  describe('markRead', () => {
    it('marks a single notification as read', async () => {
      const notif = mockNotification();
      prisma.notification.findUnique.mockResolvedValue(notif);
      prisma.notification.update.mockResolvedValue({ ...notif, isRead: true });

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.markRead(req, res, next);

      expect(prisma.notification.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { isRead: true },
      });
      expect(res.json).toHaveBeenCalledWith({ message: 'Marked as read.' });
    });

    it('returns 404 when notification not found', async () => {
      prisma.notification.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.markRead(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Not found.' });
    });

    it('returns 404 when notification belongs to another user', async () => {
      const notif = mockNotification({ userId: 'other-user' });
      prisma.notification.findUnique.mockResolvedValue(notif);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.markRead(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Not found.' });
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.notification.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.markRead(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // deleteOne
  // ---------------------------------------------------------------------------
  describe('deleteOne', () => {
    it('deletes a notification belonging to the user', async () => {
      const notif = mockNotification();
      prisma.notification.findUnique.mockResolvedValue(notif);
      prisma.notification.delete.mockResolvedValue(notif);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.deleteOne(req, res, next);

      expect(prisma.notification.delete).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(res.json).toHaveBeenCalledWith({ message: 'Deleted.' });
    });

    it('returns 404 when notification not found', async () => {
      prisma.notification.findUnique.mockResolvedValue(null);

      const { req, res, next } = mockReqResNext({}, { id: '999' });
      await controller.deleteOne(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Not found.' });
    });

    it('returns 404 when notification belongs to another user', async () => {
      const notif = mockNotification({ userId: 'other-user' });
      prisma.notification.findUnique.mockResolvedValue(notif);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.deleteOne(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ error: 'Not found.' });
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.notification.findUnique.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, { id: '1' });
      await controller.deleteOne(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });
});
