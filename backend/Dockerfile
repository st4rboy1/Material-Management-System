# ============================================
# Backend Dockerfile - Multi-stage build
# ============================================

# Stage 1: Dependencies
FROM node:20-alpine AS dependencies
WORKDIR /app/backend

# Copy package files
COPY package.json package-lock.json ./
RUN npm ci --only=production && \
    npm cache clean --force

# Stage 2: Development dependencies (for build)
FROM node:20-alpine AS dev-dependencies
WORKDIR /app/backend
COPY package.json package-lock.json ./
RUN npm ci

# Stage 3: Builder (Prisma generation)
FROM node:20-alpine AS builder
WORKDIR /app/backend

# Copy all source and dependencies
COPY --from=dev-dependencies /app/backend/node_modules ./node_modules
COPY prisma ./prisma
COPY src ./src
COPY package.json ./

# Generate Prisma client
RUN npx prisma generate

# Stage 4: Runtime
FROM node:20-alpine

WORKDIR /app/backend

# Install dumb-init for proper signal handling
RUN apk add --no-cache dumb-init

# Copy production dependencies from stage 1
COPY --from=dependencies /app/backend/node_modules ./node_modules

# Copy built artifacts from builder
COPY --from=builder /app/backend/node_modules/.prisma ./.prisma

# Copy application code
COPY package.json ./
COPY src ./src
COPY prisma ./prisma

# Set environment
ENV NODE_ENV=production
EXPOSE 5000

# Use dumb-init to handle signals properly
ENTRYPOINT ["dumb-init", "--"]

# Start application
CMD ["node", "src/server.js"]
