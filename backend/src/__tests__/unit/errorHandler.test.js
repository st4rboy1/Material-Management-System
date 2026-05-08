const { PrismaClientKnownRequestError } = require('@prisma/client/runtime/library');
const { notFound, errorHandler } = require('../../middleware/errorHandler');

// Helper to create mock req/res/next
const mockReqResNext = (overrides = {}) => {
  const req = { originalUrl: '/api/test', ...overrides };
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  };
  const next = jest.fn();
  return { req, res, next };
};

describe('notFound middleware', () => {
  it('returns 404 with the requested URL in the message', () => {
    const { req, res, next } = mockReqResNext({ originalUrl: '/api/nonexistent' });
    notFound(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Not Found',
      message: 'Route /api/nonexistent not found',
    });
  });
});

describe('errorHandler middleware', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  it('handles validation errors with 400 status', () => {
    const { req, res, next } = mockReqResNext();
    const err = {
      type: 'validation',
      details: ['field is required'],
      message: 'Validation failed',
    };

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Validation Error',
      details: ['field is required'],
    });
  });

  it('handles Prisma P2002 unique constraint violation with 409', () => {
    const { req, res, next } = mockReqResNext();
    const err = new PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: '5.0.0',
    });

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Duplicate Entry',
      message: 'A record with this value already exists.',
    });
  });

  it('handles Prisma P2003 foreign key constraint violation with 400', () => {
    const { req, res, next } = mockReqResNext();
    const err = new PrismaClientKnownRequestError('Foreign key constraint failed', {
      code: 'P2003',
      clientVersion: '5.0.0',
    });

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Reference Error',
      message: 'Referenced record does not exist.',
    });
  });

  it('handles Prisma P2025 record not found with 404', () => {
    const { req, res, next } = mockReqResNext();
    const err = new PrismaClientKnownRequestError('Record not found', {
      code: 'P2025',
      clientVersion: '5.0.0',
    });

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Not Found',
      message: 'Record not found.',
    });
  });

  it('uses custom statusCode from error when provided', () => {
    const { req, res, next } = mockReqResNext();
    const err = new Error('Forbidden');
    err.statusCode = 403;

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'Forbidden' }));
  });

  it('defaults to 500 when no statusCode on error', () => {
    process.env.NODE_ENV = 'development';
    const { req, res, next } = mockReqResNext();
    const err = new Error('Something broke');

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'Something broke' }));
  });

  it('masks 5xx error messages in production', () => {
    process.env.NODE_ENV = 'production';
    const { req, res, next } = mockReqResNext();
    const err = new Error('secret database details');

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'Internal Server Error' });
  });

  it('does not mask 4xx error messages in production', () => {
    process.env.NODE_ENV = 'production';
    const { req, res, next } = mockReqResNext();
    const err = new Error('Bad input');
    err.statusCode = 422;

    errorHandler(err, req, res, next);

    expect(res.status).toHaveBeenCalledWith(422);
    expect(res.json).toHaveBeenCalledWith({ error: 'Bad input' });
  });

  it('includes stack trace in development mode', () => {
    process.env.NODE_ENV = 'development';
    const { req, res, next } = mockReqResNext();
    const err = new Error('Dev error');

    errorHandler(err, req, res, next);

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ stack: expect.any(String) }));
  });

  it('excludes stack trace in production', () => {
    process.env.NODE_ENV = 'production';
    const { req, res, next } = mockReqResNext();
    const err = new Error('Prod error');
    err.statusCode = 400;

    errorHandler(err, req, res, next);

    const jsonArg = res.json.mock.calls[0][0];
    expect(jsonArg.stack).toBeUndefined();
  });

  it('falls back to "Internal Server Error" when error has no message', () => {
    process.env.NODE_ENV = 'development';
    const { req, res, next } = mockReqResNext();
    const err = new Error();
    err.message = '';

    errorHandler(err, req, res, next);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: 'Internal Server Error' }),
    );
  });
});
