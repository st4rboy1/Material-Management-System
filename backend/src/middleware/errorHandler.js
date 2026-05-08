const { PrismaClientKnownRequestError } = require('@prisma/client/runtime/library');

const notFound = (req, res, next) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.originalUrl} not found`,
  });
};

const errorHandler = (err, req, res, next) => {
  console.error('Error:', err.message);

  if (process.env.NODE_ENV === 'development') {
    console.error(err.stack);
  }

  // Validation errors
  if (err.type === 'validation') {
    return res.status(400).json({
      error: 'Validation Error',
      details: err.details,
    });
  }

  // Prisma unique constraint violation (replaces PG code 23505)
  if (err instanceof PrismaClientKnownRequestError && err.code === 'P2002') {
    return res.status(409).json({
      error: 'Duplicate Entry',
      message: 'A record with this value already exists.',
    });
  }

  // Prisma foreign key constraint violation (replaces PG code 23503)
  if (err instanceof PrismaClientKnownRequestError && err.code === 'P2003') {
    return res.status(400).json({
      error: 'Reference Error',
      message: 'Referenced record does not exist.',
    });
  }

  // Prisma record not found
  if (err instanceof PrismaClientKnownRequestError && err.code === 'P2025') {
    return res.status(404).json({
      error: 'Not Found',
      message: 'Record not found.',
    });
  }

  const statusCode = err.statusCode || 500;

  // Mask internal error details in production for 5xx errors
  const isProduction = process.env.NODE_ENV === 'production';
  const is5xxError = statusCode >= 500;
  const errorMessage =
    isProduction && is5xxError ? 'Internal Server Error' : err.message || 'Internal Server Error';

  res.status(statusCode).json({
    error: errorMessage,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

module.exports = { notFound, errorHandler };
