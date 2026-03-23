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

The project has a full test infrastructure in place across all layers.

### Backend (Jest + Supertest)

- **Test runner:** Jest 29 with `cross-env NODE_ENV=test`
- **File locations:** `backend/src/__tests__/unit/` and `backend/src/__tests__/integration/`
- **Run:** `cd backend && npm test` (or `npm run test:watch` / `npm run test:coverage`)
- **Prisma mock:** `jest.mock('../../config/prisma')` resolves to `src/config/__mocks__/prisma.js` which uses `mockDeep()` from `jest-mock-extended`. **Never** try to auto-mock PrismaClient directly — use this file. Mock is reset via `mockReset(prisma)` in `afterEach` (configured in `src/__tests__/setup.js`)
- **Auth helper:** `src/__tests__/helpers/auth.js` exports `generateToken(userId, role)`, `authHeader(userId, role)`, and `mockUser(overrides)`. Default test user UUID: `'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'`
- **Key behaviours to remember when writing tests:**
  - JWT payload is `{ userId }` — NOT `{ id }`
  - Login endpoint uses `email` field — NOT `username`
  - Inactive user returns **403** — NOT 401
  - `mockUser` has `passwordHash` field — NOT `password`
  - Rate limiters are skipped in `NODE_ENV=test`
  - `app.js` is exported without `listen()` — fully supertest-compatible

**Unit test pattern:**
```js
jest.mock('../../config/prisma');
const prisma = require('../../config/prisma');
const { mockReq, mockRes, mockNext } = require('../helpers/express');

beforeEach(() => { mockRes.status.mockReturnValue(mockRes); });

it('returns 200 with data', async () => {
  prisma.material.findMany.mockResolvedValue([...]);
  await getAll(mockReq(), mockRes, mockNext);
  expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({ data: [...] }));
});
```

**Integration test pattern:**
```js
const request = require('supertest');
const app = require('../../app');
const { authHeader, mockUser } = require('../helpers/auth');
jest.mock('../../config/prisma');
const prisma = require('../../config/prisma');

it('GET /api/materials returns 200', async () => {
  prisma.user.findUnique.mockResolvedValue(mockUser());
  prisma.material.findMany.mockResolvedValue([]);
  prisma.material.count.mockResolvedValue(0);
  const res = await request(app).get('/api/materials').set(authHeader());
  expect(res.status).toBe(200);
});
```

### Frontend (Vitest + React Testing Library)

- **Test runner:** Vitest 4 with jsdom environment
- **File locations:** `frontend/src/__tests__/components/` (and other subdirs as needed)
- **Run:** `cd frontend && npm test` (or `npm run test:watch` / `npm run test:ui`)
- **Setup file:** `frontend/src/__tests__/setup.ts` — imports `@testing-library/jest-dom`
- **Mock the API:** `vi.mock('../../services/api')` — mock `api.get`, `api.post`, etc. as needed
- **Key DOM quirks to remember:**
  - Login form labels are NOT linked to inputs with `htmlFor` — use `document.querySelector('input[type="password"]')` instead of `getByLabelText`
  - MaterialForm inputs have no `placeholder` text — use `getByRole` or `getByText` queries
  - Wrap renders in `await act(async () => { render(...) })` when the component fires async effects on mount

**Component test pattern:**
```tsx
import { render, screen, fireEvent, act } from '@testing-library/react';
import { vi } from 'vitest';
import api from '../../services/api';

vi.mock('../../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

it('renders the form', async () => {
  (api.get as ReturnType<typeof vi.fn>).mockResolvedValue({ data: [] });
  await act(async () => { render(<MyForm />); });
  expect(screen.getByRole('button', { name: /create/i })).toBeInTheDocument();
});
```

### E2E (Playwright)

- **Config:** `playwright.config.ts` at workspace root
- **Spec files:** `e2e/*.spec.ts`
- **Install (once, when network available):** `npm install --save-dev @playwright/test && npx playwright install chromium`
- **Run:** `npx playwright test` (requires both frontend + backend running, or use `webServer` config)
- Specs cover: auth flow (login/logout/redirect), materials list/search/form, purchase orders list/filter

### Load Tests (k6)

- **Scripts:** `k6/config.js` (shared options), `k6/auth.js`, `k6/materials.js`, `k6/purchaseOrders.js`
- **Not run in CI** — manual only against a staging/local environment
- **Run:** `k6 run k6/auth.js` (requires k6 binary: https://k6.io/docs/get-started/installation/)
- Three preset option sets: `smokeOptions` (1 VU), `loadOptions` (50 VU), `stressOptions` (200 VU)
- Use env vars `BASE_URL`, `TEST_EMAIL`, `TEST_PASS` to point at target environment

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
- **CI checks:** install dependencies → Prisma schema validation → backend Jest tests → frontend Vitest tests → frontend type-check + build
- Ensure the PR passes all CI checks before merging
- Keep commits focused: one logical change per PR when possible
- **Commit hooks policy:** use normal commits with Husky hooks enabled before every push (`git commit ...` without `--no-verify` or `HUSKY=0`) so lint/format checks run locally and issues are caught before CI
- **README.md must be updated with every PR** — reflect any new features, changed commands, new environment variables, new pages/routes, or architectural changes introduced by the PR before committing
- **Every PR must include a description/summary of changes** — when asked to commit or create a PR, always automatically output a ready-to-paste GitHub PR description (no need for the user to ask). Format it as a markdown block with: a title, a short overview sentence, and a bullet list of specific changes grouped by area (Frontend / Backend / Chores). The description should be complete enough to paste directly into the GitHub PR description field.

## Adding a New Entity (Checklist)

1. Add model in `backend/prisma/schema.prisma` with `@@map()` → run `npx prisma migrate dev`
2. Create `backend/src/controllers/<entity>.controller.js` — map camelCase↔snake_case in responses
3. Create `backend/src/routes/<entity>.routes.js` with Swagger JSDoc + middleware chain (`auth`, `roleCheck`, `validators`, `validate`)
4. Add validator rules in `middleware/validators.js`
5. Mount in `app.js`: `app.use('/api/<entities>', require('./routes/<entity>.routes'))`
6. Create frontend page(s) in `frontend/src/pages/<entities>/`
7. Add lazy import + route in `frontend/src/routes.tsx` (wrap with `PrivateRoute` + `roles` if needed)
8. Call `auditLog()` in controller after create/update/delete operations

## Workflow Orchestration

### 1. Plan Node Default
- Enter plan mode for ANY non-trivial task (3+ steps or architectural decisions)
- If something goes sideways, STOP and re-plan immediately — don't keep pushing
- Use plan mode for verification steps, not just building
- Write detailed specs upfront to reduce ambiguity

### 2. Subagent Strategy
- Use subagents liberally to keep main context window clean
- Offload research, exploration, and parallel analysis to subagents
- For complex problems, throw more compute at it via subagents
- One task per subagent for focused execution

### 3. Self-Improvement Loop
- After ANY correction from the user: update `tasks/lessons.md` with the pattern
- Write rules for yourself that prevent the same mistake
- Ruthlessly iterate on these lessons until mistake rate drops
- Review lessons at session start for relevant project

### 4. Verification Before Done
- Never mark a task complete without proving it works
- Diff behavior between main and your changes when relevant
- Ask yourself: "Would a staff engineer approve this?"
- Run tests, check logs, demonstrate correctness

### 5. Demand Elegance (Balanced)
- For non-trivial changes: pause and ask "is there a more elegant way?"
- If a fix feels hacky: "Knowing everything I know now, implement the elegant solution"
- Skip this for simple, obvious fixes — don't over-engineer
- Challenge your own work before presenting it

### 6. Autonomous Bug Fixing
- When given a bug report: just fix it. Don't ask for hand-holding
- Point at logs, errors, failing tests — then resolve them
- Zero context switching required from the user
- Go fix failing CI tests without being told how

## Task Management

1. **Plan First**: Write plan to `tasks/todo.md` with checkable items
2. **Verify Plan**: Check in before starting implementation
3. **Track Progress**: Mark items complete as you go
4. **Explain Changes**: High-level summary at each step
5. **Document Results**: Add review section to `tasks/todo.md`
6. **Capture Lessons**: Update `tasks/lessons.md` after corrections

## Core Principles

- **Simplicity First**: Make every change as simple as possible. Impact minimal code.
- **No Laziness**: Find root causes. No temporary fixes. Senior developer standards.
- **Minimal Impact**: Changes should only touch what's necessary. Avoid introducing bugs.
