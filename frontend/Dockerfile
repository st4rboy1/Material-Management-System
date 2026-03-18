# ============================================
# Frontend Dockerfile - Multi-stage build
# ============================================

# Stage 1: Builder
FROM node:20-alpine AS builder

WORKDIR /app/frontend

# Copy package files
COPY package.json package-lock.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY src ./src
COPY public ./public
COPY tsconfig.json tsconfig.node.json vite.config.ts index.html ./
COPY components.json ./

# Build the application
RUN npm run build

# Stage 2: Runtime (production)
FROM node:20-alpine AS runtime

WORKDIR /app/frontend

# Install serve to run the built app
RUN npm install -g serve

# Copy built assets from builder
COPY --from=builder /app/frontend/build ./build

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=15s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000', res => { if (res.statusCode !== 200) throw new Error(res.statusCode) })"

# Start application
CMD ["serve", "-s", "build", "-l", "3000"]
