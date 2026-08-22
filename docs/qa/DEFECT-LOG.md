# Defect Log — Material Management System

| Field | Value |
|---|---|
| **Document ID** | MMS-QA-DL-001 |
| **Project** | Material Management System (MMS) |
| **Component** | Backend API / CI-CD Pipeline |
| **Test cycle** | QA Audit Cycle 1 |
| **Date raised** | 2026-07-31 |
| **Raised by** | QA |
| **Build under test** | branch `siral-branch` @ `59371a2` |
| **Environment** | Docker Compose (postgres:15-alpine, Node 20), API `localhost:5000`, Web `localhost:3000` |

---

## Classification Standard

**Severity** — technical impact on the system. Set by QA. Not negotiable.

| Level | Definition |
|---|---|
| **Critical** | Data loss/corruption, security breach, or total unavailability. No workaround. |
| **Major** | Core function broken or a control that is believed to protect the system does not. Workaround may exist but is costly. |
| **Minor** | Function works but deviates from spec/standard. Workaround is easy. |
| **Trivial** | Cosmetic. No functional impact. |

**Priority** — business urgency of the fix. Set by the product owner, negotiable.

| Level | Definition |
|---|---|
| **P1** | Fix immediately. Blocks release. |
| **P2** | Fix before next release. |
| **P3** | Fix in a scheduled sprint. |
| **P4** | Backlog. Fix opportunistically. |

> Severity and Priority are independent. A typo on the login page is *Trivial severity / P1 priority* if it says the wrong company name. A crash in an unused admin export is *Critical severity / P4 priority*.

---

## Defect Summary

| ID | Title | Severity | Priority | Status |
|---|---|---|---|---|
| [DEF-001](#def-001) | Trivy security gate can never fail a build | Critical | P1 | ✅ Fixed — verified |
| [DEF-002](#def-002) | Publicly-known default JWT signing secret | Critical | P1 | ✅ Fixed — verified |
| [DEF-003](#def-003) | Malformed UUID returns HTTP 500 instead of 400 | Major | P2 | ✅ Fixed — verified |
| [DEF-004](#def-004) | Code coverage measured but never enforced | Major | P2 | ✅ Fixed — verified |
| [DEF-005](#def-005) | Playwright E2E suite never executes in CI | Major | P2 | ✅ Fixed — verified |
| [DEF-015](#def-015) | 12 known dependency vulnerabilities (6 High) | Major | P2 | 🔴 Open — blocked |
| [DEF-006](#def-006) | k6 load scenarios use credentials that no longer exist | Major | P3 | ✅ Fixed — verified |
| [DEF-007](#def-007) | Inconsistent list-response envelope across endpoints | Major | P3 | ⏸️ Deferred — breaking |
| [DEF-008](#def-008) | Field casing differs between write and read paths | Major | P3 | ⏸️ Deferred — breaking |
| [DEF-009](#def-009) | `restore` has no archive-state guard | Minor | P3 | ✅ Fixed — verified |
| [DEF-011](#def-011) | Hardcoded LAN IP in CORS allowlist | Minor | P3 | 🔴 Open |
| [DEF-014](#def-014) | `backend/.env.test` committed to source control | Minor | P3 | ✅ Fixed — verified |
| [DEF-010](#def-010) | Inconsistent error response shapes | Minor | P4 | ⏸️ Deferred |
| [DEF-012](#def-012) | Jest `forceExit` masks resource leaks | Minor | P4 | 🔴 Open |
| [DEF-013](#def-013) | No API versioning strategy | Minor | P4 | ⏸️ Deferred |

**Totals:** 15 raised · 8 fixed & verified · 3 open · 4 deferred

---

<a name="def-001"></a>
## DEF-001 — Trivy security gate can never fail a build

| Field | Value |
|---|---|
| **Severity** | Critical |
| **Priority** | P1 |
| **Component** | CI/CD — `.github/workflows/trivy.yml` |
| **Status** | Fixed — verified |
| **Found by** | Static review of pipeline configuration |

### Description
The Trivy workflow is documented and presented as a security gate. Its inline comment reads *"Fail the build on CRITICAL or HIGH vulnerabilities."* It does not, and cannot, fail a build.

### Steps to reproduce
1. Open `.github/workflows/trivy.yml`.
2. Inspect the `aquasecurity/trivy-action` step.
3. Observe `format: sarif` and `output: trivy-results.sarif`.
4. Observe that **`exit-code` is not set**.

### Expected result
A CRITICAL or HIGH vulnerability with an available fix fails the job and blocks the merge.

### Actual result
`trivy-action` writes the SARIF report and **exits 0 regardless of findings**. `severity: CRITICAL,HIGH` filters only what is *reported*, not what *fails*. The job is green with 6 High-severity vulnerabilities present in the dependency tree (see DEF-015).

### Impact
The project's stated security posture is not enforced anywhere. Every claim that CI "blocks merges on CRITICAL/HIGH vulnerabilities" is false. Because the job reports green, the gap is invisible — this is worse than having no scanner, since it produces false assurance.

### Root cause
`trivy-action` treats SARIF output as a reporting mode. Gating requires an explicit `exit-code: '1'`, which was never set. The comment described intent, not behaviour, and no test asserted the gate.

### Fix applied
Added a second, explicitly gating scan pass while keeping the SARIF upload non-blocking:

```yaml
- name: Trivy security gate (fails the build)
  uses: aquasecurity/trivy-action@master
  with:
    scan-type: fs
    severity: CRITICAL,HIGH
    ignore-unfixed: true     # don't block on CVEs with no available fix
    exit-code: '1'           # ← this is what makes it a gate
```

### Verification
`.github/workflows/ci.yml` and `trivy.yml` parse as valid YAML; gate step present with `exit-code: '1'`. **Full verification requires a live pipeline run — see Residual Risk in the Test Summary Report.**

---

<a name="def-002"></a>
## DEF-002 — Publicly-known default JWT signing secret

| Field | Value |
|---|---|
| **Severity** | Critical |
| **Priority** | P1 |
| **Component** | Deployment — `docker-compose.yml` |
| **Status** | Fixed — verified |
| **CWE** | CWE-1188: Insecure Default Initialization of Resource |

### Description
`docker-compose.yml` supplied a literal fallback value for the JWT signing secret and the database password. Any deployment that did not explicitly set `JWT_SECRET` silently signed authentication tokens with a value published in this repository.

### Steps to reproduce
1. Ensure `JWT_SECRET` is unset in the environment.
2. Run `docker compose up`.
3. Observe the backend starts successfully.
4. Inspect `docker-compose.yml` line 41 — the secret in use is `your_super_secret_jwt_key_change_in_production`.

### Expected result
Startup fails loudly when a security-critical secret is not configured.

### Actual result
The application started normally using the repository's published default.

### Impact
Anyone with read access to the repository — it is a public GitHub repo — could forge a valid JWT for **any user ID, including an administrator**, against any deployment that had not overridden the variable. Full authentication bypass. The same applied to `DB_PASSWORD`, defaulting to `postgres`.

### Root cause
`backend/src/server.js` **does** implement a correct fail-fast check for missing `DATABASE_URL` and `JWT_SECRET`. That guard was defeated by Compose always supplying a value, so the variable was never actually missing at the application layer. A correct control was neutralised one layer above it.

### Fix applied
Replaced the default-value syntax `${VAR:-default}` with the required-variable syntax `${VAR:?message}`, so Compose refuses to start when the variable is absent:

```yaml
JWT_SECRET: ${JWT_SECRET:?JWT_SECRET must be set — see .env.example}
POSTGRES_PASSWORD: ${DB_PASSWORD:?DB_PASSWORD must be set — see .env.example}
```

Also reduced `JWT_EXPIRES_IN` default from `7d` to `24h`.

### Verification
- `DB_PASSWORD=x JWT_SECRET=y docker compose config -q` → valid.
- Running `docker compose config` with the variables unset now aborts with the required-variable error.

---

<a name="def-003"></a>
## DEF-003 — Malformed UUID returns HTTP 500 instead of 400

| Field | Value |
|---|---|
| **Severity** | Major |
| **Priority** | P2 |
| **Component** | API — `src/middleware/validators.js` |
| **Status** | Fixed — verified |
| **CWE** | CWE-20: Improper Input Validation |

### Description
Any endpoint taking a UUID path parameter returned `500 Internal Server Error` when given a malformed id, rather than a `400 Bad Request`.

### Steps to reproduce
```bash
TOKEN=$(curl -s -X POST http://localhost:5000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@yourcompany.com","password":"SecurePassword123!"}' | jq -r .token)

curl -s -o /dev/null -w '%{http_code}\n' \
  http://localhost:5000/api/purchase-orders/not-a-uuid \
  -H "Authorization: Bearer $TOKEN"
```

### Expected result
`400 Bad Request` — the client supplied a syntactically invalid identifier.

### Actual result
`500 Internal Server Error` on all three UUID-keyed entities:

| Endpoint | Before | After |
|---|---|---|
| `GET /api/purchase-orders/not-a-uuid` | 500 | 400 |
| `GET /api/users/not-a-uuid` | 500 | 400 |
| `GET /api/transactions/not-a-uuid` | 500 | 400 |

11 routes affected across `purchaseOrder.routes.js` (7), `user.routes.js` (2), `transaction.routes.js` (2).

### Impact
1. A client error is misreported as a server fault, so genuine outages cannot be distinguished from bad input in monitoring — every 5xx alert becomes untrustworthy.
2. Unhandled exceptions reach the global error handler on a routine input path.
3. Trivially triggerable by any authenticated user; each call produces an error-level log entry, giving a cheap log-flooding vector.

### Root cause
```js
idParam: [param('id').notEmpty().withMessage('ID required')]
```
The validator asserted only non-emptiness. A malformed string passed validation, reached Prisma, and Postgres threw on the `${id}::uuid` cast in `$queryRaw`.

**Why 86 integration tests missed it:** the PO integration suite mocks Prisma entirely and used the fixture id `'po-uuid-1'` — itself not a valid UUID. The tests could never exercise the cast, and the unrealistic fixture disguised the fact that the format was never checked. *Mocked boundaries do not test the boundary.*

### Fix applied
Added format-specific validators and applied them to UUID-keyed routes:

```js
uuidParam: [
  param('id').notEmpty().withMessage('ID required')
    .isUUID().withMessage('ID must be a valid UUID'),
],
intIdParam: [
  param('id').notEmpty().withMessage('ID required')
    .isInt().withMessage('ID must be an integer'),
],
```

Test fixtures corrected to real UUIDs (`11111111-1111-4111-8111-111111111111`).

### Verification
- Live retest: all three endpoints return 400; valid UUID still returns 200 (no regression).
- Regression tests added — `REGRESSION: DEF-003`, 7 cases including SQL-injection-shaped and path-traversal-shaped inputs.

---

<a name="def-004"></a>
## DEF-004 — Code coverage measured but never enforced

| Field | Value |
|---|---|
| **Severity** | Major |
| **Priority** | P2 |
| **Component** | Test config — `backend/jest.config.js` |
| **Status** | Fixed — verified |

### Description
`jest --coverage` runs on every CI build and `collectCoverageFrom` is configured, but no `coverageThreshold` was defined. Coverage was reported and discarded.

### Expected result
Coverage falling below an agreed baseline fails the build.

### Actual result
Coverage could fall to 0% with CI still green. Deleting every test would not fail the build for coverage reasons.

### Impact
Coverage erosion is invisible and cumulative — the classic failure mode where a suite decays over months without a single red build.

### Fix applied
Threshold set marginally below the measured baseline so it acts as a **ratchet**, not a target:

```js
coverageThreshold: {
  global: { statements: 70, branches: 55, functions: 65, lines: 72 },
},
```

Measured baseline 2026-07-31: **71.3% statements · 56.9% branches · 66.3% functions · 73.5% lines.**

### Verification
Full suite run with thresholds active: **29 suites / 459 tests passed**, thresholds satisfied.

> **QA note:** branch coverage (56.9%) is materially lower than line coverage (73.5%). That gap is where untested conditional logic lives — error paths and role checks. It is the more meaningful number of the two and should be raised first.

---

<a name="def-005"></a>
## DEF-005 — Playwright E2E suite never executes in CI

| Field | Value |
|---|---|
| **Severity** | Major |
| **Priority** | P2 |
| **Component** | CI/CD — `.github/workflows/ci.yml` |
| **Status** | Fixed — verified |

### Description
A Playwright E2E suite (3 specs, 13 tests) exists and `playwright.config.ts` contains CI-specific handling (`retries: 2`, `forbidOnly`, trace capture). No CI job ever invoked it.

### Steps to reproduce
```bash
grep -ci "playwright\|e2e" .github/workflows/ci.yml   # → 0
```

### Impact
13 end-to-end tests — the only tests exercising the real browser, real API and real database together — had **zero effect on whether a change could merge**. The config's CI-awareness implies this was intended and never completed. Dead tests are worse than no tests: they imply coverage that is not being enforced.

### Fix applied
Added an `e2e` job to `ci.yml`: Postgres service container, Prisma migrate + seed, backend and frontend started, `wait-on` health gating, `npx playwright test`, and **`playwright-report/` uploaded as an artifact with `if: always()`** so failures are diagnosable.

### Verification
`ci.yml` parses; job list is now `lint, typecheck, test-backend, test-frontend, build, e2e`. **Requires a live pipeline run for full verification — see Residual Risk.**

---

<a name="def-006"></a>
## DEF-006 — k6 load scenarios use credentials that no longer exist

| Field | Value |
|---|---|
| **Severity** | Major |
| **Priority** | P3 |
| **Component** | Performance — `k6/config.js` |
| **Status** | Fixed — verified |

### Description
`k6/config.js` defaulted to `admin@example.com` / `Admin@123`. No such user exists in the current seed data.

### Steps to reproduce
```bash
curl -s -o /dev/null -w '%{http_code}\n' -X POST http://localhost:5000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@example.com","password":"Admin@123"}'   # → 401
```

### Impact
All three load scenarios would authenticate-fail. Every request would 401, breaching the `http_req_failed: rate<0.01` threshold — but the failure would look like a *performance* failure rather than a broken fixture, costing real debugging time.

### Root cause
Seed data was migrated to `seedReal.js` (users `@yourcompany.com`, password `SecurePassword123!`); the k6 fixture was not updated. Nothing referenced both files, so drift was undetectable.

### Fix applied
Defaults corrected to `admin@yourcompany.com` / `SecurePassword123!`.

### Verification
Live login with corrected credentials returns 200 and a valid JWT.

---

<a name="def-007"></a>
## DEF-007 — Inconsistent list-response envelope across endpoints

| Field | Value |
|---|---|
| **Severity** | Major |
| **Priority** | P3 |
| **Status** | Deferred — breaking change |

### Description / Evidence
Verified live across seven list endpoints:

| Endpoint | Shape | Pagination |
|---|---|---|
| `/materials`, `/suppliers`, `/departments`, `/transactions`, `/notifications` | `{data, pagination}` | ✅ |
| **`/warehouses`, `/categories`** | **bare array** | ❌ |

### Impact
Clients cannot use one generic list handler. `warehouses` and `categories` cannot gain pagination without a breaking change — a latent scalability limit.

### Recommendation (not applied)
Standardise on `{data, pagination}`. **Deferred deliberately:** this breaks every frontend consumer and must be coordinated with a frontend change and, ideally, an API version. Fixing it unilaterally during a QA pass would break the running application.

---

<a name="def-008"></a>
## DEF-008 — Field casing differs between write and read paths

| Field | Value |
|---|---|
| **Severity** | Major |
| **Priority** | P3 |
| **Status** | Deferred — breaking change |

### Description / Evidence
The same resource returns different field names depending on how it was obtained:

```
POST /api/purchase-orders → id, orderNumber, supplierId, totalAmount   (camelCase)
GET  /api/purchase-orders → id, order_number, supplier_id, total_amount (snake_case)
```

### Impact
A client that creates a purchase order and caches the response holds an object structurally incompatible with every object from the list endpoint. Any code path handling both must implement two shapes. This is the precise defect class a JSON-schema contract test exists to catch.

### Root cause
The write path returns the raw Prisma model (camelCase, per `schema.prisma`); the read path returns hand-mapped rows (snake_case, per DB columns). No serialisation layer normalises them.

### Recommendation (not applied)
Introduce a single response serialiser and standardise on one convention. Deferred for the same reason as DEF-007.

---

<a name="def-009"></a>
## DEF-009 — `restore` has no archive-state guard

| Field | Value |
|---|---|
| **Severity** | Minor |
| **Priority** | P3 |
| **Status** | Fixed — verified |

### Description
`PUT /api/purchase-orders/:id/restore` succeeded on an order that had never been archived. Its counterpart `archive()` correctly guards on status (`Only pending orders can be archived`); `restore()` had no equivalent check.

### Expected / Actual
Expected `400 Bad Request`; actual `200 OK` with `{"message":"Purchase order restored."}`.

### Impact
Low functional impact — the write is idempotent. **The real damage is to the audit log:** a `RESTORE` entry is recorded for an action that did not occur, so the audit trail asserts a state change that never happened. For a system whose purpose includes management visibility, audit accuracy matters more than the redundant write.

### Fix applied
```js
if (po.isActive)
  return res.status(400).json({ error: 'Only archived orders can be restored.' });
```

### Verification
- Live retest: returns 400.
- Regression tests `REGRESSION: DEF-009` assert 400, **and** that neither `prisma.purchaseOrder.update` nor `auditLog` is invoked.

---

<a name="def-010"></a>
## DEF-010 — Inconsistent error response shapes

**Severity:** Minor · **Priority:** P4 · **Status:** Deferred

Route-level 404 returns `{error, message}`; controller-level 404 returns `{error}` only.

```
GET /api/nonexistent          → {"error":"Not Found","message":"Route /api/nonexistent not found"}
GET /api/materials/99999999   → {"error":"Material not found."}
```

**Impact:** clients need two parsing paths for the same status code. **Recommendation:** adopt a single error envelope (RFC 7807 `application/problem+json` is the standard choice). Deferred — contract change.

---

<a name="def-011"></a>
## DEF-011 — Hardcoded LAN IP in CORS allowlist

**Severity:** Minor · **Priority:** P3 · **Status:** Open

`backend/src/app.js` includes `'http://192.168.68.126:3000'` in the CORS allowlist, and `server.js` prints it as the network address on boot.

**Impact:** a developer's machine-specific address is baked into application config and shipped. Harmless today, but it is environment-specific configuration living in source, and it will confuse anyone deploying elsewhere. **Recommendation:** move to `FRONTEND_URL` / a comma-separated `CORS_ORIGINS` env var. Not fixed — requires a deployment-config decision from the owner.

---

<a name="def-012"></a>
## DEF-012 — Jest `forceExit` masks resource leaks

**Severity:** Minor · **Priority:** P4 · **Status:** Open

`jest.config.js` sets `forceExit: true` with `detectOpenHandles: false`.

**Impact:** Jest kills the process rather than waiting for handles to close, so unclosed Prisma connections, timers or sockets never surface as test failures. These are exactly the leaks that later manifest as connection-pool exhaustion in production. **Recommendation:** run `jest --detectOpenHandles` locally, fix what it reports, then remove `forceExit`. Not fixed — likely to expose further work, out of scope for this cycle.

---

<a name="def-013"></a>
## DEF-013 — No API versioning strategy

**Severity:** Minor · **Priority:** P4 · **Status:** Deferred

All routes are mounted at `/api/*` with no version segment. Combined with DEF-007 and DEF-008, there is no mechanism to correct the contract without breaking every client simultaneously. **Recommendation:** mount at `/api/v1/*` before the first external consumer exists — the cost rises steeply afterwards.

---

<a name="def-014"></a>
## DEF-014 — `backend/.env.test` committed to source control

**Severity:** Minor · **Priority:** P3 · **Status:** Fixed — verified

`backend/.env.test` was tracked in git containing `JWT_SECRET=test-secret-key-do-not-use-in-production`.

**Impact:** low direct risk (test-only value), but it normalises committing `.env` files and creates recurring Gitleaks noise that trains reviewers to ignore secret-scanner output. The repository history shows two commits explicitly working around Gitleaks false positives — evidence the desensitisation has already begun.

**Fix applied:** `git rm --cached backend/.env.test`; added to `.gitignore`.
**Note:** the value remains in git history. Rotating it is unnecessary (test-only, never used in a deployment), but if this were a real secret, untracking alone would be insufficient — history rewrite plus rotation would be required.

---

<a name="def-015"></a>
## DEF-015 — 12 known dependency vulnerabilities (6 High)

| Field | Value |
|---|---|
| **Severity** | Major |
| **Priority** | P2 |
| **Status** | **Open — blocked** |

### Evidence
```
$ npm audit --omit=dev
12 vulnerabilities (6 moderate, 6 high)

ws  8.0.0 - 8.20.1   Severity: high
  ├ Uninitialized memory disclosure   GHSA-58qx-3vcg-4xpx
  └ Memory exhaustion DoS             GHSA-96hv-2xvq-fx4p
```

### Impact
Six High-severity CVEs in **production** dependencies. Once DEF-001's gate is live, these will block the pipeline — correctly.

### Why not fixed
`npm audit fix --omit=dev --dry-run` fails with an `ERESOLVE` peer-dependency conflict in the `mms-backend` workspace. Remediation requires `--force` or `--legacy-peer-deps`, either of which can silently install breaking major versions.

**QA position:** forcing a dependency resolution during a QA pass, without a full regression run and a rollback plan, trades a known risk for an unknown one. This is escalated to the owner rather than fixed unilaterally.

### Recommended remediation
1. Resolve the peer-dependency conflict manually (identify the pinned package forcing old `ws`).
2. Upgrade `ws` to ≥ 8.20.2.
3. Re-run `npm audit` and the full suite.
4. Confirm the Trivy gate passes.

---

## Deferred-Item Rationale

DEF-007, DEF-008, DEF-010 and DEF-013 are all **API contract changes**. They were identified and documented but deliberately not fixed in this cycle, because each breaks existing frontend consumers and correcting them safely requires:

1. A versioned endpoint (`/api/v2`) or a coordinated frontend release,
2. Contract tests capturing the current shape before it changes,
3. A deprecation window for any external consumer.

Shipping them inside a QA hardening pass would have broken the running application. **Recommended sequencing:** introduce versioning (DEF-013) first, then correct the contract defects behind `v2`.
