# Development Guide

This guide explains when and how to use each npm script in the Material Management System.

---

## Daily Development

### `npm run dev`

**When:** Every time you start coding  
**What it does:** Starts BOTH backend (nodemon on port 5000) + frontend (Vite on port 3000) in parallel  
**You see:** Two colored terminal outputs side-by-side:
```
[backend] ✅ Database connected successfully (Prisma)
[backend] 🚀 Server running on port 5000
[frontend] ➜  Local:   http://localhost:3000/
```

**Browser auto-opens:** `http://localhost:3000`

**To stop:** Press `Ctrl+C` in terminal

---

## Database Management

### `npx prisma migrate dev`

**When:** You modified `backend/prisma/schema.prisma` (added/changed a model)  
**What it does:**
1. Creates a new migration file in `backend/prisma/migrations/`
2. Applies the migration to your local database
3. Regenerates the Prisma client

**Example workflow:**
```bash
# You edited schema.prisma to add a Notification model
$ cd backend
$ npx prisma migrate dev --name add_notifications
# ✓ Migration created in migrations/20260226_add_notifications
# ✓ Database updated
# ✓ Prisma Client regenerated
```

**Run from:** `backend/` directory or root with `npm --prefix backend run migrate`

### `npx prisma db push`

**When:** You want to skip creating a migration file (quick prototyping in personal dev only)  
**What it does:** Directly pushes schema changes to DB without creating a migration file  
**⚠️ Avoid in:** Team projects (no migration history for teammates to follow)

```bash
$ cd backend
$ npx prisma db push
# ✓ Database updated (no migration file created)
```

### `npx prisma studio`

**When:** You need to visually browse or manually edit database data  
**What it does:** Opens a GUI database browser at `http://localhost:5555`  
**Use cases:**
- Verify seeded data loaded correctly
- Manually create/edit records for testing
- Check relationships between tables

```bash
$ cd backend
$ npx prisma studio
# Opens http://localhost:5555 in browser
```

### `npx prisma generate`

**When:** Prisma client becomes out of sync (rarely needed in normal workflow)  
**What it does:** Regenerates the Prisma client based on current schema  
**Included in:** `migrate dev` automatically, so rarely needed standalone

---

## Data Seeding

### `npm run seed`

**When:**
- First-time setup (populate DB with sample data)
- You want to reset demo data to initial state
- Testing features that need realistic data

**What it does:** Runs `backend/database/seed.js`

**Creates:**
- Default admin account (`admin@mms.com` / `Password123!`)
- Manager account (`manager@mms.com` / `Password123!`)
- 2+ staff accounts
- 10+ sample materials with categories
- 5+ suppliers
- 3+ warehouses
- Sample transactions and purchase orders

**Output in console:**
```
✅ Admin user created (admin@mms.com)
✅ Seeded 10 materials
✅ Seeded 5 suppliers
...
Database seeded successfully!
```

**Run from:** Root directory as `npm run seed`

---

## Production Ready

### `npm run build`

**When:** Preparing code to deploy to a server (NOT during local development)  
**What it does:**
1. TypeScript type-check of frontend code
2. Builds optimized frontend (`vite build`)
3. Creates minified bundle: `frontend/build/` folder

**Output:**
```
✓ 735 modules transformed
build/index.html             0.75 kB
build/assets/index-*.css    24.31 kB
build/assets/*.js files    ~250+ kB (gzipped ~85KB)
✓ built in 4.84s
```

**Artifacts created:** `frontend/build/` folder with production-ready HTML/JS/CSS

**Note:** Backend doesn't need "building" — it runs as-is from `backend/src/`

**When to use:**
- Before committing (verify no TypeScript errors)
- Pre-deployment check
- CI/CD pipelines

---

## Individual Services (Rare)

### `npm run backend`

**When:** You want backend running but NOT the frontend (e.g., testing API with Postman)  
**What it does:** Starts only `npm --prefix backend run dev` (nodemon on port 5000)  
**Why rare:** Usually you need both via `npm run dev`

```bash
$ npm run backend
[backend] ✅ Database connected
[backend] 🚀 Server running on port 5000
# Terminal stays open, frontend not running
```

### `npm run frontend`

**When:** Backend is already running elsewhere, you just want to restart frontend  
**What it does:** Starts only `npm --prefix frontend run dev` (Vite on port 3000)  
**Connects to:** Backend on `http://localhost:5000` (auto-proxied via `vite.config.ts`)

```bash
$ npm run frontend
[frontend] VITE v6.4.1 ready in 550 ms
[frontend] ➜  Local: http://localhost:3000/
```

---

## Typical Developer Day

### Morning - Starting Fresh

```bash
# Clean slate
$ npm run dev

# [Opens two terminals side-by-side with backend + frontend running]
# Browser opens: http://localhost:3000
# You're logged in automatically via stored JWT token
```

### Mid-Day - Modified Database Schema

```bash
# You added a new field to Material model in schema.prisma
$ cd backend
$ npx prisma migrate dev --name add_material_rating
# ✓ Creates migration file
# ✓ Updates database
# ✓ Regenerates Prisma client
# [Back to coding with `npm run dev` still running in other terminal]
```

### Mid-Day - Need to Check Raw Database Data

```bash
# New terminal (keep `npm run dev` running elsewhere)
$ cd backend
$ npx prisma studio
# Opens http://localhost:5555
# Browse tables visually, check relationships
# Close browser tab when done
```

### Before Committing - Verify Build

```bash
# New terminal (keep `npm run dev` running)
$ npm run build
# ✓ TypeScript check passes
# ✓ Frontend builds successfully
# ✓ No errors detected
# [Safe to commit]
```

### After Code Review - Reset Demo Data

```bash
# Merge PR, pull main, want fresh seeds
$ npm run seed
# Database reset to initial state with sample data
# Ready for testing
```

---

## When You DON'T Use These

| Command | NOT for | Why |
|---|---|---|
| `npm run build` | Daily development | Too slow (4+ minutes), unnecessary during coding |
| `npx prisma db push` | Team projects | No migration file history created for teammates |
| `npm run seed` | After you've added real data | Overwrites all existing data with samples |
| `npm run backend` alone | Normal workflow | Usually need both servers running together |
| `npm run frontend` alone | Normal workflow | Usually need both servers running together |
| `npx prisma generate` | Regularly | Auto-generated by `migrate dev`, rarely needed standalone |

---

## Troubleshooting

### "Port 5000 already in use"

```bash
# Find process using port 5000
netstat -ano | findstr :5000

# Kill process (replace PID with actual number)
taskkill /PID 12345 /F

# Or just restart: Ctrl+C then npm run dev
```

### "Database connection refused"

- Check `backend/.env` — is `DATABASE_URL` correct?
- Verify PostgreSQL is running
- Test connection: `psql "postgresql://user:password@localhost:5432/material_management"`

### "Frontend not loading after code changes"

- Browser cache: Hard refresh (`Ctrl+Shift+R` or `Cmd+Shift+R`)
- Vite cache: Delete `frontend/.vite/` folder
- Node cache: Delete `node_modules/` and `npm ci`

### "TypeScript errors in build"

```bash
$ npm run build
# Shows errors — fix them in editor
# Re-run npm run build to verify
```

---

## Environment Setup Checklist

- [ ] Node.js 18+ installed (`node --version`)
- [ ] PostgreSQL 14+ running (`psql --version`)
- [ ] `.env` file created in `backend/` with `DATABASE_URL` and `JWT_SECRET`
- [ ] Dependencies installed (`npm ci`)
- [ ] Database migrated (`npx prisma migrate dev`)
- [ ] Sample data seeded (`npm run seed`)
- [ ] Both servers start without errors (`npm run dev`)
- [ ] Browser opens to `http://localhost:3000` automatically

---

## Quick Reference

```bash
# Start here (daily)
npm run dev

# Database work
cd backend && npx prisma migrate dev --name your_migration_name
cd backend && npx prisma studio

# Reset data
npm run seed

# Pre-commit check
npm run build

# API reference
curl http://localhost:5000/api-docs
```

For API endpoint details, see [README.md](../README.md#api-endpoints).
