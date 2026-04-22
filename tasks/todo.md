# Task Plan

- [x] Fix department employee-card source
- [x] Add transaction company fields
- [x] Add employee issued-material endpoint
- [x] Add employee detail view UI
- [x] Add department company sorting/filtering
- [x] Add employee column in company/department issued cards
- [x] Run tests and build

## Progress

- Updated department backend detail logic to source active recipients from `employee` records (not users).
- Added department listing support for `company_id`, `sort_by`, and `sort_order` (including company name sort).
- Added employee traceability fields in department and company issued-material/recent-transaction payloads.
- Added derived company fields to transaction list/detail responses.
- Added employee issued-material endpoint: `GET /api/employees/:id/materials-issued`.
- Added employee detail page and route at `/employees/:id`.
- Updated transactions and department frontend pages to display company/employee context.

## Verification

- PASS: `cd backend && npm test -- employee.controller.test.js transaction.controller.test.js`
- PASS: `cd frontend && npm run build`

## Review

- Completed. Changes are validated in targeted backend suites and frontend production build.

---

## Task Plan (Interactive Floor Plan)

- [x] Add Prisma models for floor plans, zones, and seats
- [x] Add backend floor plan APIs (`/api/floor-plans`)
- [x] Add backend floor seat APIs (`/api/floor-seats`)
- [x] Add validators and mount routes in app
- [x] Build frontend `/floor-plan` page and sidebar navigation
- [x] Reuse `TransactionForm` with prefilled seat context for Issue/Return actions
- [x] Add integration tests and run validation

## Progress (Interactive Floor Plan)

- Added normalized schema models: `FloorPlan`, `FloorZone`, and `FloorSeat` with company/department/employee foreign keys.
- Implemented floor plan CRUD and layout APIs, including seat list endpoint with low-stock seat overlays.
- Implemented seat assignment and seat materials summary endpoints for popup-style seat details.
- Added new frontend route `/floor-plan`, sidebar entry under Workspace, and a full seat-map page.
- Added seat actions: Issue/Return buttons open the existing transaction modal prefilled with company, department, and employee.
- Implemented Phase 3 editor with `react-konva`: draggable zones and seats, zone resizing, zone/seat add-remove controls, editable canvas dimensions/background image, and persisted layout save workflow.
- Added frontend test coverage for Floor Plan page edit-mode controls.

## Verification (Interactive Floor Plan)

- PASS: `cd backend && npm test -- floorPlan.routes.test.js`
- PASS: `cd frontend && npm test -- src/__tests__/components/TransactionForm.test.tsx`
- PASS: `cd frontend && npm test -- src/__tests__/components/FloorPlanPage.test.tsx`
- PASS: `cd frontend && npm run build`
- PASS: `cd frontend && npm test` (full suite)
- PASS: `cd backend && npm test` (full suite)
- PASS: `cd backend && npx prisma validate`

## Review (Interactive Floor Plan)

- Completed with all planned phases through Phase 3. Interactive Floor Plan now includes production-ready editing and validation pass across backend and frontend suites.

---

## Task Plan (Docker Runtime Dependency Drift Fix)

- [x] Reproduce frontend container import failure for `react-konva`
- [x] Apply immediate dependency restore inside running frontend container
- [x] Add durable startup sync to keep `/app/node_modules` aligned with lockfile
- [x] Rebuild/restart containers and verify runtime imports and frontend build

## Progress (Docker Runtime Dependency Drift Fix)

- Diagnosed that mounted frontend `node_modules` volume can drift from `package-lock.json`, causing Vite import-analysis failures even after image rebuild.
- Added `frontend/docker-dev-entrypoint.sh` lock-hash check to run `npm ci --force` when lockfile hash changes or critical packages are missing.
- Updated `frontend/Dockerfile.dev` to use the new entrypoint script for repeatable dependency sync on container startup.
- Removed obsolete Compose `version` key warning in `docker-compose.yml`.

## Verification (Docker Runtime Dependency Drift Fix)

- PASS: `docker compose exec frontend node -e "import('react-konva').then(() => console.log('react-konva import ok'))"`
- PASS: `docker compose exec frontend node -e "import('konva').then(() => console.log('konva import ok'))"`
- PASS: `docker compose exec frontend npm run -s build`
- PASS: `docker compose logs --tail=60 frontend` (Vite running and dependency sync executed)

## Review (Docker Runtime Dependency Drift Fix)

- Completed. Frontend dev container now self-heals dependency drift and reliably resolves floor-plan canvas imports after dependency changes.

---

## Task Plan (TypeScript 6 CI Merge Fix)

- [x] Inspect failing CI jobs and identify root cause
- [x] Upgrade frontend TypeScript lint tooling for TypeScript 6 compatibility
- [x] Fix frontend TypeScript 6 compile error in audit log page
- [x] Re-run CI-equivalent checks locally
- [x] Prepare branch for merge by committing lockfile and code updates

## Progress (TypeScript 6 CI Merge Fix)

- Confirmed CI failures were caused by `npm ci` peer-resolution conflicts between `typescript@6.x` and `typescript-eslint@8.57.1`.
- Upgraded frontend dev dependency `typescript-eslint` to `^8.59.0` (supports TypeScript `<6.1.0`).
- Updated `frontend/src/pages/AuditLog.tsx` debounce ref typing to browser-safe `ReturnType<typeof setTimeout>` for TypeScript 6.
- Verified all CI-equivalent pipeline commands pass locally.

## Verification (TypeScript 6 CI Merge Fix)

- PASS: `npm ci`
- PASS: `npx prettier --check "backend/**/*.js" "frontend/**/*.{ts,tsx}" "*.{json,yml,yaml}"`
- PASS: `cd backend && npm run lint`
- PASS: `cd frontend && npm run lint`
- PASS: `cd frontend && npx tsc --noEmit`
- PASS: `cd backend && DATABASE_URL=postgresql://ci:ci@localhost:5432/ci npx prisma validate`
- PASS: `cd backend && npm test`
- PASS: `cd frontend && npm test`
- PASS: `cd frontend && npm run build`

## Review (TypeScript 6 CI Merge Fix)

- Completed. This branch now installs cleanly with `npm ci` and passes lint, typecheck, backend tests, frontend tests, and build locally.
