'use strict';

jest.mock('../../config/prisma');

const prisma = require('../../config/prisma');
const controller = require('../../controllers/audit.controller');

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

const mockAuditLog = (overrides = {}) => ({
  id: BigInt(1),
  userId: 'user-1',
  action: 'CREATE',
  entityType: 'material',
  entityId: '42',
  details: { name: 'Widget' },
  ipAddress: '127.0.0.1',
  createdAt: new Date('2025-06-01'),
  user: { username: 'jdoe', firstName: 'John', lastName: 'Doe', role: { name: 'admin' } },
  ...overrides,
});

describe('audit.controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // getAll
  // ---------------------------------------------------------------------------
  describe('getAll', () => {
    it('returns paginated audit logs with default params', async () => {
      const log = mockAuditLog();
      prisma.auditLog.count.mockResolvedValue(1);
      prisma.auditLog.findMany.mockResolvedValue([log]);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getAll(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({
              id: 1,
              user_id: 'user-1',
              action: 'CREATE',
              entity_type: 'material',
              entity_id: '42',
              username: 'jdoe',
              user_name: 'John Doe',
              user_role: 'admin',
            }),
          ]),
          pagination: expect.objectContaining({ total: 1, page: 1 }),
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('applies filters for user_id, action, entity_type', async () => {
      prisma.auditLog.count.mockResolvedValue(0);
      prisma.auditLog.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext(
        {},
        {},
        { user_id: 'u1', action: 'DELETE', entity_type: 'material', page: '2', limit: '10' },
      );
      await controller.getAll(req, res, next);

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'u1',
            action: 'DELETE',
            entityType: 'material',
          }),
          skip: 10,
          take: 10,
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('applies date range filters', async () => {
      prisma.auditLog.count.mockResolvedValue(0);
      prisma.auditLog.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext(
        {},
        {},
        { date_from: '2025-01-01', date_to: '2025-12-31' },
      );
      await controller.getAll(req, res, next);

      const call = prisma.auditLog.findMany.mock.calls[0][0];
      expect(call.where.createdAt).toEqual({
        gte: new Date('2025-01-01'),
        lte: new Date('2025-12-31'),
      });
    });

    it('applies search filter', async () => {
      prisma.auditLog.count.mockResolvedValue(0);
      prisma.auditLog.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext({}, {}, { search: 'john' });
      await controller.getAll(req, res, next);

      const call = prisma.auditLog.findMany.mock.calls[0][0];
      expect(call.where.OR).toBeDefined();
      expect(call.where.OR).toHaveLength(4);
    });

    it('handles null user gracefully', async () => {
      const log = mockAuditLog({ user: null });
      prisma.auditLog.count.mockResolvedValue(1);
      prisma.auditLog.findMany.mockResolvedValue([log]);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getAll(req, res, next);

      const row = res.json.mock.calls[0][0].data[0];
      expect(row.username).toBeNull();
      expect(row.user_name).toBeNull();
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.auditLog.count.mockRejectedValue(err);
      prisma.auditLog.findMany.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getAll(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });

  // ---------------------------------------------------------------------------
  // getRecent
  // ---------------------------------------------------------------------------
  describe('getRecent', () => {
    it('returns recent logs with default limit', async () => {
      const log = mockAuditLog();
      prisma.auditLog.findMany.mockResolvedValue([log]);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getRecent(req, res, next);

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 15 }));
      expect(res.json).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            id: 1,
            action: 'CREATE',
            entity_type: 'material',
            user_name: 'John Doe',
            user_role: 'admin',
          }),
        ]),
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('caps limit at 30', async () => {
      prisma.auditLog.findMany.mockResolvedValue([]);

      const { req, res, next } = mockReqResNext({}, {}, { limit: '100' });
      await controller.getRecent(req, res, next);

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 30 }));
    });

    it('handles null user gracefully', async () => {
      const log = mockAuditLog({ user: null });
      prisma.auditLog.findMany.mockResolvedValue([log]);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getRecent(req, res, next);

      const row = res.json.mock.calls[0][0][0];
      expect(row.user_name).toBeNull();
    });

    it('calls next(err) on DB error', async () => {
      const err = new Error('DB failure');
      prisma.auditLog.findMany.mockRejectedValue(err);

      const { req, res, next } = mockReqResNext({}, {}, {});
      await controller.getRecent(req, res, next);

      expect(next).toHaveBeenCalledWith(err);
    });
  });
});
