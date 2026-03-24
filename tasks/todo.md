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
