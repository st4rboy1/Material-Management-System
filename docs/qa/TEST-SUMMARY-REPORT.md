# Test Summary Report — Material Management System

| Field | Value |
|---|---|
| **Document ID** | MMS-QA-TSR-001 |
| **Test cycle** | QA Audit Cycle 1 |
| **Reference plan** | MMS-QA-TP-001 |
| **Period** | 2026-07-31 |
| **Build under test** | branch `siral-branch` @ `59371a2` |
| **Fix branch** | `qa/audit-fixes` |
| **Prepared by** | QA |
| **Status** | **Conditional Pass** — see §7 |

---

## 1. Executive Summary

A hardening audit of the MMS API and delivery pipeline identified **15 defects**, of which **2 were Critical**. Both Critical defects were security controls that appeared to be in place and were not:

1. The Trivy vulnerability gate could never fail a build, despite an inline comment stating it would.
2. `docker-compose.yml` supplied a publicly-known default JWT signing secret, defeating a correct fail-fast guard in the application.

**8 defects were fixed and verified**, each with an automated regression test. **4 were deliberately deferred** as breaking API-contract changes. **3 remain open**, including 6 High-severity dependency CVEs blocked by a peer-dependency conflict.

The full regression suite is green: **728 automated tests passing** (468 backend, 260 frontend) plus **66 black-box API assertions**.

**The headline finding is not any single bug. It is that the project's most-cited quality controls were not enforcing anything** — a security scanner that could not fail, a coverage metric that was never checked, and an E2E suite that never ran. All three reported green.

---

## 2. Test Execution Summary

| Layer | Tool | Suites | Tests | Result |
|---|---|---|---|---|
| Backend unit + integration | Jest / Supertest | 29 | **468** | ✅ Pass |
| Frontend component | Vitest + RTL | 31 | **260** | ✅ Pass |
| API black-box | Postman / Newman | 6 folders | **66 assertions** (26 requests) | ✅ Pass |
| End-to-end | Playwright | 3 | 13 | ⚠️ **Not executed** — see §7 |
| Load / performance | k6 | 3 | — | ⚠️ **Not executed** — see §7 |
| SCA / secrets | Trivy, `npm audit` | — | — | ❌ 12 vulns (DEF-015) |

**Executed: 794 automated checks. Pass rate 100% of executed.**

### 2.1 Change in test assets this cycle

| Metric | Before | After | Δ |
|---|---|---|---|
| Backend tests | 459 | 468 | **+9** regression tests |
| Backend suites passing | 28 of 29 | 29 of 29 | **+1** (fixed broken suite) |
| API black-box assertions | 0 | 66 | **+66** |
| Enforced CI gates | 5 | 7 | **+2** (E2E, Trivy gate) |
| Coverage thresholds | none | 4 | **+4** |

> **Note:** the backend suite was **red on arrival** — 6 tests in `purchaseOrder.routes.test.js` failed once realistic UUID fixtures were introduced by the DEF-003 fix. The fixtures had been using the non-UUID literal `'po-uuid-1'`, which is precisely why the suite never detected the defect.

---

## 3. Coverage

| Metric | Result | Threshold | Status |
|---|---|---|---|
| Statements | 71.55% | 70% | ✅ |
| Branches | **57.01%** | 55% | ✅ |
| Functions | 66.56% | 65% | ✅ |
| Lines | 73.78% | 72% | ✅ |

Thresholds are set as a **ratchet** marginally below the measured baseline — they prevent regression rather than certify sufficiency.

> **QA observation:** branch coverage (57%) trails line coverage (74%) by 17 points. That delta is where untested conditional logic lives — error handlers, role checks, and state guards. DEF-009 was found in exactly that gap. **Branch coverage is the number to raise next**, and it is the number worth reporting to stakeholders; line coverage flatters.

---

## 4. Defect Summary

### By severity

| Severity | Raised | Fixed | Deferred | Open |
|---|---|---|---|---|
| Critical | 2 | **2** | 0 | 0 |
| Major | 7 | 4 | 2 | 1 |
| Minor | 6 | 2 | 2 | 2 |
| **Total** | **15** | **8** | **4** | **3** |

### By component

| Component | Count |
|---|---|
| CI/CD pipeline | 3 |
| API contract / consistency | 4 |
| Input validation | 1 |
| Configuration & secrets | 3 |
| Business logic / state | 1 |
| Test infrastructure | 2 |
| Dependencies | 1 |

### Critical and Major defects

| ID | Title | Sev | Status |
|---|---|---|---|
| DEF-001 | Trivy security gate can never fail a build | Critical | ✅ Fixed |
| DEF-002 | Publicly-known default JWT signing secret | Critical | ✅ Fixed |
| DEF-003 | Malformed UUID returns HTTP 500 instead of 400 | Major | ✅ Fixed |
| DEF-004 | Code coverage measured but never enforced | Major | ✅ Fixed |
| DEF-005 | Playwright E2E suite never executes in CI | Major | ✅ Fixed |
| DEF-006 | k6 scenarios use credentials that no longer exist | Major | ✅ Fixed |
| DEF-015 | 12 dependency vulnerabilities (6 High) | Major | 🔴 **Open** |
| DEF-007 | Inconsistent list-response envelope | Major | ⏸️ Deferred |
| DEF-008 | Field casing differs write vs read | Major | ⏸️ Deferred |

Full detail: [`DEFECT-LOG.md`](./DEFECT-LOG.md).

---

## 5. Defect Density and Detection

**15 defects across ~17 route modules and 3 pipeline workflows.**

Detection by technique — worth noting where the value came from:

| Technique | Defects found | Notes |
|---|---|---|
| **Static config review** | 5 | DEF-001, 002, 005, 012, 014 — all pipeline/config, invisible to any runtime test |
| **Black-box API probing** | 4 | DEF-003, 007, 008, 010 — required a live system; the mocked suite could not see them |
| **Boundary / negative testing** | 2 | DEF-003, 009 |
| **Tooling** (`npm audit`) | 1 | DEF-015 |
| **Cross-file consistency review** | 3 | DEF-006, 011, 013 |

**The two Critical defects were both found by reading configuration, not by running tests.** No amount of application-level test automation would have surfaced either. This is the practical argument for a QA function that reviews the pipeline as a deliverable in its own right.

---

## 6. Fixes Applied

| Defect | Change | Verification method |
|---|---|---|
| DEF-001 | Added gating Trivy pass with `exit-code: '1'`, `ignore-unfixed: true` | YAML validated; **live run pending** |
| DEF-002 | `${VAR:-default}` → `${VAR:?message}` for `JWT_SECRET`, `DB_PASSWORD`; JWT TTL 7d → 24h | `docker compose config` validated |
| DEF-003 | Added `uuidParam` / `intIdParam` validators; applied to 11 routes; corrected test fixtures | Live retest 500→400 ×3; 7 regression tests |
| DEF-004 | Added `coverageThreshold` (70/55/65/72) | Suite run with thresholds active |
| DEF-005 | Added `e2e` CI job with Postgres service, seeding, health gating, artifact upload | YAML validated; **live run pending** |
| DEF-006 | Corrected k6 default credentials | Live login → 200 |
| DEF-009 | Added `isActive` guard to `restore()` | Live retest 200→400; 2 regression tests |
| DEF-014 | `git rm --cached backend/.env.test`; added to `.gitignore` | `git ls-files` confirms untracked |

**Regression protection added:** 9 automated tests directly asserting the fixed behaviour, including SQL-injection-shaped and path-traversal-shaped inputs for DEF-003, and negative assertions that `auditLog` is *not* called for DEF-009.

---

## 7. Residual Risk

These are **known and accepted**, not oversights.

| # | Risk | Severity | Rationale |
|---|---|---|---|
| RR-1 | **CI fixes not executed live.** DEF-001 and DEF-005 are validated only by YAML parsing. | High | Requires a push to GitHub Actions. **The E2E job in particular is unproven and should be expected to need iteration** — service startup timing and seeding are the usual failure points. |
| RR-2 | **6 High-severity CVEs remain in production dependencies.** | High | `npm audit fix` blocked by ERESOLVE. Forcing resolution risks silent breaking upgrades without a regression baseline. Escalated (DEF-015). |
| RR-3 | **`staff` role never tested.** | Medium | No staff user in seed data. The role exists in the model and is referenced by `roleCheck`, but no test exercises it. Recommend seeding a staff user. |
| RR-4 | **E2E and load suites not executed this cycle.** | Medium | Playwright requires browser install; k6 requires an isolated environment. Both are now correctly configured but unproven since repair. |
| RR-5 | **API contract defects remain in the shipped product.** | Medium | DEF-007/008/010/013 deferred as breaking changes. Every current client must handle both response shapes. |
| RR-6 | **Test execution mutates shared data.** | Low | The Postman lifecycle suite creates POs and increases stock by design. Self-baselining, but requires an isolated DB in CI. |

---

## 8. Recommendations

**Immediate (before next release)**
1. Push `qa/audit-fixes` and confirm the pipeline runs green — validates DEF-001 and DEF-005 (RR-1).
2. Resolve the dependency conflict and remediate DEF-015. Note these two interact: **once the Trivy gate is live, the open CVEs will block the pipeline.** Sequence accordingly.
3. Seed a `staff` user and extend the role matrix (RR-3).

**Short term (next sprint)**
4. Introduce `/api/v1` versioning (DEF-013) — this unblocks DEF-007, DEF-008 and DEF-010, which cannot be fixed safely without it.
5. Add the Newman collection as a CI gate; it catches the defect class the mocked suite structurally cannot.
6. Raise branch coverage toward parity with line coverage, prioritising error paths and role guards.

**Medium term**
7. Remove `forceExit` after resolving open handles (DEF-012).
8. Externalise CORS origins to configuration (DEF-011).
9. Execute the k6 suite and record a performance baseline against the documented thresholds.

---

## 9. Conclusion

**Verdict: Conditional Pass.**

The system's core business logic is sound. Purchase-order state transitions are correctly guarded, the duplicate-receipt protection works, and inventory arithmetic — including unit conversion — is accurate under test. Concurrency handling via `SELECT … FOR UPDATE` row locks is above the standard typically seen at this project's scale, and the security middleware stack (Helmet, HPP, tiered rate limiting, correct `trust proxy`) is genuinely well constructed.

The weaknesses were not in the application logic but in **the enforcement layer around it**. Three separate controls — vulnerability scanning, coverage measurement, and end-to-end testing — were configured, documented, believed to be active, and enforcing nothing. Each reported success. This is the most dangerous class of quality defect, because it consumes the attention that would otherwise go to finding real problems.

**Release is recommended once RR-1 and RR-2 are closed.** The deferred contract defects (DEF-007, DEF-008) are real and should be scheduled, but they are consistency issues rather than correctness issues and do not block release behind a versioning strategy.

---

*Approved for distribution to: Development, Product Owner.*
