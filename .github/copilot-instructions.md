# Material Management System — Copilot Instructions

## Architecture Overview

Monorepo with npm workspaces (`backend/` + `frontend/`). Backend is **Node.js/Express (CommonJS)** with **Prisma ORM** on PostgreSQL. Frontend is **React 18 + TypeScript** using Vite, Tailwind CSS v4, and React Router 6.

- **Backend entry:** `backend/src/server.js` → `app.js` (Express setup, all routes mounted under `/api/*`)
- **Frontend entry:** `frontend/src/index.tsx` → `App.tsx` → `routes.tsx` (lazy-loaded pages)
- Vite dev server proxies `/api` to `http://localhost:5000` — frontend runs on port 3000

## Environment Variables

Backend (`backend/.env`):

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `DATABASE_URL` | **Yes** | — | PostgreSQL connection string for Prisma |
| `JWT_SECRET` | **Yes** | — | Secret key for signing JWT tokens |
| `JWT_EXPIRES_IN` | No | `24h` | Token expiration duration |
| `PORT` | No | `5000` | Backend server port |
| `NODE_ENV` | No | — | `development` enables morgan logging, verbose errors, relaxed rate limits |
| `FRONTEND_URL` | No | `http://localhost:3000` | CORS allowed origin |
| `SMTP_HOST` | No | `smtp.gmail.com` | Email server host |
| `SMTP_PORT` | No | `587` | Email server port |
| `SMTP_USER` | No* | — | Email sender address (required for email features) |
| `SMTP_PASS` | No* | — | Email sender password (required for email features) |
| `NOTIFICATION_EMAIL` | No* | — | Recipient for low-stock alert emails |

Frontend (`frontend/.env`):

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `VITE_API_URL` | No | `http://localhost:5000/api` | Backend API base URL |

## Key Data Flow

1. Frontend calls `api.ts` (Axios instance with JWT interceptor) → Express routes → controller → Prisma → PostgreSQL
2. API responses use **snake_case** keys (`category_id`, `created_at`); Prisma models use **camelCase** (`categoryId`, `createdAt`) — controllers manually map between them in every response
3. All list endpoints return `{ data: [...], pagination: { total, page, limit, totalPages, hasNext, hasPrev } }` via `formatPaginationResponse()` in `backend/src/utils/pagination.js`
4. Auth token stored in `localStorage` as `mms_token`; user object as `mms_user`

## Backend Conventions

- **Pattern:** `routes/*.routes.js` → `controllers/*.controller.js` → Prisma client (singleton in `config/prisma.js`)
- **Middleware chain:** `auth` (JWT verify) → `roleCheck('admin','manager')` → `validators.fieldName` → `validate` → controller
- **Roles:** `admin`, `manager`, `staff` — checked via `roleCheck(...allowedRoles)` middleware
- **Validation:** `express-validator` rules in `middleware/validators.js`, executed by `middleware/validate.js`
- **Error handling:** Controllers call `next(err)`; global handler in `middleware/errorHandler.js` catches Prisma errors (P2002=duplicate, P2003=FK violation, P2025=not found)
- **Audit logging:** Call `auditLog(userId, action, entityType, entityId, oldValues, newValues, req)` from controllers after mutations
- **Swagger docs:** JSDoc annotations in route files, auto-served at `/api-docs`
- **Stock mutations** in `transaction.controller.js` use `prisma.$transaction` with raw `SELECT ... FOR UPDATE` to prevent race conditions

## Frontend Conventions

- **TypeScript** — all frontend code is `.tsx`/`.ts` (fully migrated from JS)
- **Routing:** Lazy-loaded pages in `routes.tsx` with `PrivateRoute` wrapper; pass `roles={['admin','manager']}` to restrict access
- **State:** React Context only (`AuthContext`, `ThemeContext`) — no Redux/Zustand
- **Notifications:** `notistack` — use `enqueueSnackbar()` for toast messages
- **Theme:** Dark/light via Tailwind `dark` class on `<html>`, persisted to `localStorage` key `mms_theme`
- **API calls:** Always use the shared `api` instance from `services/api.ts` — auto-attaches JWT, redirects to `/login` on 401
- **Path alias:** `@/` maps to `frontend/src/` (configured in `vite.config.ts`)

## Testing

No test suite exists yet. Backend has `jest` in devDependencies and a `test` script (`jest --coverage`) but no test files have been written. When adding tests:
- Place backend tests alongside source files or in a `__tests__/` directory
- The Jest config comes from defaults — no custom `jest.config.js` exists
- Frontend has no test runner configured

## Development Commands

**Quick Start (first time):**
```bash
npm ci                        # Install dependencies
npx prisma migrate dev        # Apply database migrations
npm run seed                  # Seed sample data
npm run dev                   # Start both backend + frontend (concurrently)
```

**Then visit:** `http://localhost:3000` (frontend auto-opens)

**Individual services (if needed in separate terminals):**
```bash
npm run backend               # Backend only (nodemon on port 5000)
npm run frontend              # Frontend only (Vite on port 3000)
npm run build                 # Build frontend for production

# From backend/ directory:
npx prisma migrate dev        # Create + apply migration
npx prisma db push            # Push schema without migration file
npx prisma generate           # Regenerate Prisma client
npx prisma studio             # Open visual DB browser (http://localhost:5555)
npm run seed                   # Seed sample data
```

## Database (Prisma)

- Schema: `backend/prisma/schema.prisma` — single source of truth for all models
- Tables use `@@map("snake_case")` and fields use `@map("snake_case")` for DB columns while keeping camelCase in Prisma client
- IDs: Users/Transactions/PurchaseOrders use UUID; Categories/Materials/Suppliers/Warehouses use autoincrement Int
- Soft deletes via `isActive` boolean — not actual row deletion
- Key relations: Material → Category/Supplier/Warehouse; Transaction → Material + from/to Warehouses; PurchaseOrder → PurchaseOrderItems (cascade delete)

## Git & CI Workflow

- **All changes go through pull requests** — never push directly to `main` or `develop`
- CI runs automatically on PRs targeting `main`/`develop` via `.github/workflows/ci.yml`
- **CI checks:** install dependencies → Prisma schema validation → frontend type-check + build
- Ensure the PR passes all CI checks before merging
- Keep commits focused: one logical change per PR when possible

### Opening a PR

After pushing a new branch, **always** open the PR immediately using the GitHub CLI so the description is filled in — never leave it blank:

```bash
gh pr create --base main --head <branch> --title "<type>: <summary>" --body "<full markdown description>"
```

The `--body` must contain a markdown description with one `###` section per feature/fix, each with bullet points listing every file changed and why — matching the same detail as the commit body. This is what reviewers and the PR history rely on.

**GitHub CLI (`gh`) is installed at `C:\Program Files\GitHub CLI\gh.exe`** and is on the user PATH.

### Commit Message Format

Every commit **must** include a subject line and a description body:

```
<type>: <short summary>

- <what changed and why, one bullet per logical change>
- <file or module affected>: <description>
- ...
```

**Types:** `feat`, `fix`, `refactor`, `chore`, `docs`, `test`

**Example:**
```
feat: add warehouse transfer fields to TransactionForm

- TransactionForm: add from_warehouse_id / to_warehouse_id selects shown conditionally for transfer type
- TransactionForm: add optional reference_number and unit_price inputs
- transaction.controller.js: already accepts these fields; no backend change needed
```

**Rules:**
- Subject line: imperative mood, max 72 chars, no trailing period
- Body: bullet list summarising every file/area changed and why
- Never commit with only a subject line — the description is required so the PR history is self-documenting

## Adding a New Entity (Checklist)

1. Add model in `backend/prisma/schema.prisma` with `@@map()` → run `npx prisma migrate dev`
2. Create `backend/src/controllers/<entity>.controller.js` — map camelCase↔snake_case in responses
3. Create `backend/src/routes/<entity>.routes.js` with Swagger JSDoc + middleware chain (`auth`, `roleCheck`, `validators`, `validate`)
4. Add validator rules in `middleware/validators.js`
5. Mount in `app.js`: `app.use('/api/<entities>', require('./routes/<entity>.routes'))`
6. Create frontend page(s) in `frontend/src/pages/<entities>/`
7. Add lazy import + route in `frontend/src/routes.tsx` (wrap with `PrivateRoute` + `roles` if needed)
8. Call `auditLog()` in controller after create/update/delete operations
