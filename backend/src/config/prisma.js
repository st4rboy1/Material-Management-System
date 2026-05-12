const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  // Connection pooling configuration
  datasources: {
    db: {
      url: `${process.env.DATABASE_URL}?schema=public&connection_limit=20&pool_timeout=10`,
    },
  },
});

module.exports = prisma;
