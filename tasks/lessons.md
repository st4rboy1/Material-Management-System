# Lessons

- When frontend runs in Docker with `./frontend:/app` and `/app/node_modules` volume, dependency updates in `package-lock.json` can be missed by the mounted volume. Add a startup lock-hash check and run `npm ci` on drift.
- For import-analysis errors in Vite inside containers, verify dependency visibility from container runtime directly with Node `import(...)` checks before changing app code.
- Backend Prisma models can be missing at runtime in Docker when `/app/node_modules` volume holds a stale generated client after schema changes. Add startup schema-hash checks and run `npx prisma generate` before server start.
- Reuse API pagination validators on the frontend: if backend `limit` max is 500, avoid requesting higher values (for example 1000) in page-level dependency loaders.
- Floor-plan editing UX should always explain disabled states; when no plan exists, provide a direct create action so users do not interpret the editor as non-clickable.
- For canvas seat creation, always clamp computed seat coordinates to zone bounds; generated seats should never appear partially or fully outside the selected zone.
- Avoid coupling data-refresh callbacks to transient edit-state deps (`isEditMode`, selected seat) when those callbacks are effect dependencies; this can silently refetch and wipe unsaved canvas edits.
- When opening transaction modal from floor-plan seat actions, lock organization context (type/company/department/employee) and present it read-only; asking users to reselect fixed seat context causes accidental resets.
- For floor-plan page defaults, avoid auto-selecting first company; start with explicit "Select company" to prevent unintended context and accidental edits/deletes.
- Background image fields should validate direct image file URLs (or data URLs); general webpage links often fail due to CORS and should be treated as invalid input in UI.
- Floor-plan creation names must account for archived plans too: uniqueness is company+name at DB level, so frontend auto-name logic should include inactive rows and retry on 409 conflicts.
- Browser image loading cannot use local Windows paths like `C:\...`; support drag/drop or upload-to-data-URL in UI, and allow data image values in backend validators if those backgrounds must be saved.
- For entities with unique name constraints and soft-delete/archive behavior, rename archived records to free the original name; otherwise create flows can hit repeated 409 conflicts and noisy retry logs.
- React wheel handlers can be passive in this runtime; for canvas zoom that must call preventDefault, attach a native non-passive wheel listener (`addEventListener('wheel', ..., { passive: false })`) on the scroll container.
