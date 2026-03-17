# Deployment Guide

This guide provides the recommended production deployment for Material Management System.

## Executive Recommendation

Use a split deployment:
- Frontend: Vercel
- Backend API: Railway (recommended) or Render
- Database: Managed PostgreSQL (Railway Postgres, Supabase, Neon, or RDS)

Why this is the best fit for this codebase:
- Vite frontend is static and works very well on Vercel CDN.
- Express + Prisma backend is better as a long-running service, not a serverless function.
- Managed PostgreSQL gives backups, reliability, and simpler operations.
- This setup is fast to launch and easy to scale later.

## Architecture

- Browser calls frontend URL on Vercel.
- Frontend calls backend API via VITE_API_URL.
- Backend connects to PostgreSQL via DATABASE_URL.
- Backend CORS allowlist uses FRONTEND_URL.

## Option Matrix

| Option | Frontend | Backend | Database | Recommendation |
|---|---|---|---|---|
| A | Vercel | Railway | Railway Postgres | Best overall for this project |
| B | Vercel | Render | Render Postgres or Neon | Good alternative |
| C | Single VM | Single VM | Same VM/Postgres | Not recommended for first production launch |

## Prerequisites

- GitHub repository connected to hosting providers
- Production PostgreSQL instance
- Strong JWT secret
- Domain names (optional but recommended)

## Frontend Deployment on Vercel

Create a new Vercel project from this repository with these settings:

- Framework Preset: Vite
- Root Directory: frontend
- Build Command: npm run build
- Output Directory: build
- Install Command: npm ci

Required frontend environment variable:

- VITE_API_URL=https://your-backend-domain/api

Notes:
- The frontend uses VITE_API_URL in frontend/src/services/api.ts.
- If VITE_API_URL is missing, it falls back to http://localhost:5000/api, which is not correct for production.

## Backend Deployment on Railway (Recommended)

Create a new Railway service from this repository:

- Root Directory: backend
- Build Command: npm ci
- Start Command: npm start

Set these backend environment variables:

Required:
- DATABASE_URL=postgresql://...
- JWT_SECRET=use-a-long-random-secret

Recommended:
- NODE_ENV=production
- PORT=5000
- JWT_EXPIRES_IN=24h
- FRONTEND_URL=https://your-frontend-domain

Optional email alerts:
- SMTP_HOST=smtp.gmail.com
- SMTP_PORT=587
- SMTP_USER=your-email
- SMTP_PASS=your-password-or-app-password
- NOTIFICATION_EMAIL=alerts@yourcompany.com

Post-deploy migration step:
- Run npx prisma migrate deploy in backend once per release that contains migrations.

Recommended release command pattern:
- npm ci && npx prisma migrate deploy && npm start

## Backend Deployment on Render (Alternative)

Create a Web Service from this repository:

- Root Directory: backend
- Build Command: npm ci
- Start Command: npm start

Use the same environment variables as Railway.

Run migrations during deploy:
- Add a pre-deploy command: npx prisma migrate deploy

## Database Recommendations

Use managed PostgreSQL instead of self-hosted for first production launch.

Good options:
- Railway Postgres (fastest setup with Railway backend)
- Supabase Postgres
- Neon Postgres
- AWS RDS Postgres

Production baseline:
- Enable automated backups
- Restrict network access to backend only
- Rotate DB credentials periodically
- Monitor storage and connection count

## Production Environment Variables

Backend (runtime):

| Variable | Required | Example |
|---|---|---|
| DATABASE_URL | Yes | postgresql://user:pass@host:5432/db |
| JWT_SECRET | Yes | long-random-secret |
| NODE_ENV | Recommended | production |
| PORT | Optional | 5000 |
| JWT_EXPIRES_IN | Optional | 24h |
| FRONTEND_URL | Recommended | https://app.example.com |
| SMTP_HOST | Optional | smtp.gmail.com |
| SMTP_PORT | Optional | 587 |
| SMTP_USER | Optional | noreply@example.com |
| SMTP_PASS | Optional | app-password |
| NOTIFICATION_EMAIL | Optional | alerts@example.com |

Frontend:

| Variable | Required | Example |
|---|---|---|
| VITE_API_URL | Yes | https://api.example.com/api |

## Go-Live Checklist

- Backend service starts successfully
- Database migration command succeeds
- Frontend loads without console API URL errors
- Login works in production
- CRUD smoke tests pass for materials and purchase orders
- Swagger docs open at /api-docs
- CORS allows only the frontend origin
- Optional email alert test succeeds if SMTP is configured

## Rollback Checklist

- Roll back backend to previous successful deployment
- Re-run health checks and login test
- If schema changed, ensure rollback compatibility before DB rollback
- Keep latest backup snapshot before applying destructive migrations

## CI/CD Recommendation

Current CI validates tests and build. For production automation, add:

- On push to main:
- Deploy backend service
- Deploy frontend service
- Run migration job before switching traffic

Keep deployment gated by successful CI.

## Known Platform Caveats

- Vercel is excellent for the frontend.
- Running this Express API directly as Vercel serverless functions is possible but not recommended for this architecture due to runtime limits and long-running API behavior expectations.

## Future Scaling Path

When traffic grows:
- Keep frontend on Vercel CDN
- Move backend to autoscaling container platform if needed
- Add read replicas and connection pooling for PostgreSQL
- Add uptime checks, centralized logging, and error monitoring
