# Task Plan

- [~] Add warehouse hierarchy support (building + sub-warehouse)
- [ ] Add company module (CRUD API)
- [ ] Link departments to companies
- [ ] Link users (employees) to department and company
- [~] Update frontend forms/lists for new fields
- [~] Validate with targeted tests

## Progress

- Implemented backend material guard: materials must be assigned to a sub-warehouse (room).
- Implemented Material form hierarchy flow: building -> room selector for new materials.
- Enhanced warehouse materials API payload to include sub-warehouses for hierarchy-aware detail UI.
- Enhanced Warehouse detail UI/edit dialog with hierarchy fields (type + parent + room list).
- Added/updated backend unit tests for material room-only rule.
- Added Department detail employee list section in UI and employee stats visibility.
- Added dedicated Company controller unit test suite.
- Updated material integration test fixtures for required warehouse assignment.

## Verification

- PASS: `cd backend && npm test -- src/__tests__/unit/material.controller.test.js`
- PASS: `cd backend && npm test -- src/__tests__/unit/warehouse.controller.test.js`
- PASS: `cd backend && npm test -- src/__tests__/unit/department.controller.test.js`
- PASS: `cd backend && npm test -- src/__tests__/unit/company.controller.test.js`
- PASS: `cd backend && npx jest src/__tests__/integration/material.routes.test.js --runInBand`
- ENV WORKAROUND APPLIED: installed `@rollup/rollup-linux-x64-gnu`.
- PARTIAL FRONTEND VALIDATION: targeted vitest command works with `--pool=threads`; default full run still unstable in this shell session.

## Review

- In progress
