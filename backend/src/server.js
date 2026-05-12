require('dotenv').config();
const app = require('./app');
const prisma = require('./config/prisma');

// Fail-fast if critical env vars are missing
const required = ['DATABASE_URL', 'JWT_SECRET'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error('❌ Missing required environment variables:', missing.join(', '));
  process.exit(1);
}

// Validate JWT_SECRET is strong (not default/example)
const jwtSecret = process.env.JWT_SECRET;
if (
  jwtSecret.includes('change_in_production') ||
  jwtSecret.includes('your_super_secret') ||
  jwtSecret === 'secret' ||
  jwtSecret.length < 32
) {
  console.error('❌ SECURITY: JWT_SECRET must be a strong random value (min 32 chars)');
  console.error('   Generate one: openssl rand -base64 32');
  process.exit(1);
}

// Validate POSTGRES_PASSWORD is not default
if (process.env.POSTGRES_PASSWORD === 'postgres' || !process.env.POSTGRES_PASSWORD) {
  console.error('❌ SECURITY: POSTGRES_PASSWORD must not be the default value');
  console.error('   Generate one: openssl rand -base64 24');
  process.exit(1);
}

const PORT = process.env.PORT || 5000;

// Request timeout middleware (30 seconds)
app.use((req, res, next) => {
  req.setTimeout(30000);
  res.setTimeout(30000);
  next();
});

// Test database connection
const server = prisma
  .$connect()
  .then(() => {
    console.log('✅ Database connected successfully (Prisma)');
    return app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Server running on 0.0.0.0:${PORT}`);
      console.log(`📖 API Docs: http://localhost:${PORT}/api-docs`);
      console.log(`🌐 Network access: http://192.168.68.126:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('❌ Database connection failed:', err.message);
    process.exit(1);
  });

// Graceful shutdown with timeout
const gracefulShutdown = async (signal) => {
  console.log(`\n📍 ${signal} received, shutting down gracefully...`);

  if (server) {
    server.close(async () => {
      console.log('✅ HTTP server closed');
      try {
        await prisma.$disconnect();
        console.log('✅ Database disconnected');
        process.exit(0);
      } catch (err) {
        console.error('❌ Error during disconnect:', err.message);
        process.exit(1);
      }
    });
  }

  // Force exit after 10 seconds
  setTimeout(() => {
    console.error('❌ Forced shutdown (timeout)');
    process.exit(1);
  }, 10000);
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
