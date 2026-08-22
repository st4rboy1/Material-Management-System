# Test Plan — Material Management System

| Field | Value |
|---|---|
| **Document ID** | MMS-QA-TP-001 |
| **Version** | 1.0 |
| **Date** | 2026-07-31 |
| **Author** | QA |
| **Status** | Approved for execution |
| **Standard** | Structured per IEEE 829 / ISTQB test plan conventions |

---

## 1. Introduction

The Material Management System (MMS) is a 12-module inventory and purchase-order platform replacing spreadsheet-based stock tracking for 11–20 daily users across three roles. It comprises a React 18 + TypeScript frontend, a Node.js/Express REST API (40+ endpoints, 17 route modules), and PostgreSQL accessed via Prisma, deployed with Docker Compose.

This plan covers **QA Audit Cycle 1** — a hardening pass over the API and delivery pipeline, rather than feature-acceptance testing.

## 2. Objectives

1. Verify the API enforces its stated authorization model at the API layer, not only in the UI.
2. Verify purchase-order state transitions and their effect on inventory accuracy.
3. Verify the CI/CD pipeline enforces the quality gates it claims to enforce.
4. Identify, document, fix and regression-test defects found.
5. Establish reusable automated regression assets.

## 3. Scope

### 3.1 In scope

| Area | Detail |
|---|---|
| Authentication | Login, token issue/verify, negative paths, user-enumeration resistance |
| Authorization | Role matrix for `admin` / `manager` across PO endpoints |
| Purchase-order lifecycle | `pending → approved → received`; reject, cancel, archive, restore |
| Inventory integrity | Stock movement on receipt, unit conversion, duplicate-receipt protection |
| Input validation | Path parameters, request bodies, boundary values |
| API contract | Response shape, status codes, error envelopes |
| CI/CD | Gate configuration and enforcement |
| Configuration security | Secret handling, insecure defaults |
| Dependencies | Known CVEs in production dependencies |

### 3.2 Out of scope

| Area | Reason |
|---|---|
| Frontend UI/UX and visual regression | No cross-browser tooling provisioned this cycle (BrowserStack pending) |
| Load and stress execution | k6 scenarios repaired but not executed — requires an isolated environment |
| Penetration testing | Requires authorization and specialist tooling |
| Email delivery (SMTP) | External dependency, no test harness |
| Mobile / responsive | Deferred to a cross-browser cycle |

## 4. Test Approach

A layered strategy, testing each behaviour at the cheapest layer that can prove it.

| Layer | Tool | Purpose | Volume |
|---|---|---|---|
| Unit | Jest | Controller logic, validation, policy | 20 suites |
| Component | Vitest + RTL | UI states, forms, lists | 31 suites |
| Integration (API) | Supertest | Route contracts, guards, status codes | 9 suites |
| **API (black-box)** | **Postman / Newman** | **Live system, real DB, real HTTP** | **26 requests** |
| End-to-end | Playwright | Full-stack browser journeys | 3 specs |
| Load | k6 | Latency and error-rate thresholds | 3 scenarios |
| SCA / secrets | Trivy, Gitleaks, `npm audit` | Dependency CVEs, committed secrets | Pipeline |

### 4.1 Technique selection

- **Equivalence partitioning** — status filters, role classes.
- **Boundary value analysis** — order quantities (`0`, `-5`, `1`, upper bound, non-numeric).
- **State transition testing** — the PO lifecycle, including invalid transitions (double-approve, receive-before-approve, double-receive).
- **Decision table / permission matrix** — role × action, every cell tested positively *and* negatively.
- **Negative testing** — malformed identifiers, absent credentials, wrong-role credentials.
- **Exploratory testing** — charter-based probing of configuration and pipeline behaviour.

### 4.2 Testing principle applied

> Every access-control denial is verified **at the API layer**. A control hidden in the UI is not evidence that the endpoint is protected. Every denial is paired with a **positive control** proving the endpoint works for a permitted role — otherwise a `403` is indistinguishable from a broken route.

## 5. Environment

| Component | Version / Config |
|---|---|
| Runtime | Node.js 20 |
| Database | PostgreSQL 15 (`postgres:15-alpine`) |
| Orchestration | Docker Compose — 3 containers |
| API base | `http://localhost:5000/api` |
| Web | `http://localhost:3000` |
| Build under test | branch `siral-branch` @ `59371a2` |
| Test data | `seedReal.js` — 2 users (`admin`, `manager`), 1 supplier, 1 warehouse, sample materials |

**Known environment limitation:** the seed provides no `staff` user, so the role matrix was exercised across the `admin` / `manager` boundary using admin-only endpoints (`archive`, `restore`). Staff-role verification is **untested** and carried as residual risk.

## 6. Entry Criteria

- [x] Build deploys successfully via `docker compose up`
- [x] All three containers report healthy
- [x] Seed data loads without error
- [x] API health endpoint returns 200
- [x] Existing automated suite executes

## 7. Exit Criteria

- [x] All planned test cases executed
- [x] No Critical or Major defect left open **without documented rationale**
- [x] Every fixed defect has an automated regression test
- [x] Full regression suite green
- [x] Coverage threshold enforced and met
- [x] Residual risks documented and accepted

## 8. Deliverables

| Artifact | Location |
|---|---|
| Test Plan | `docs/qa/TEST-PLAN.md` |
| Defect Log | `docs/qa/DEFECT-LOG.md` |
| Test Summary Report | `docs/qa/TEST-SUMMARY-REPORT.md` |
| API regression collection | `qa-learning/postman/MMS-API.postman_collection.json` |
| Automated regression tests | `backend/src/__tests__/integration/purchaseOrder.routes.test.js` |

## 9. Risks and Mitigations

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R1 | Mocked Prisma hides real DB behaviour | **Materialised** | High | Added black-box Postman layer against the live stack. Directly caused the discovery of DEF-003. |
| R2 | No `staff` user in seed data | High | Medium | Role matrix limited to admin/manager; documented as residual risk. Recommend seeding a staff user. |
| R3 | Pipeline fixes unverifiable locally | High | Medium | YAML validated statically; live run required before sign-off. |
| R4 | Test execution mutates shared data | **Materialised** | Low | Suite self-baselines each run; isolated DB recommended for CI. |
| R5 | Dependency remediation may break the build | Medium | High | Not forced; escalated to owner (DEF-015). |

## 10. Roles

| Role | Responsibility |
|---|---|
| QA Engineer | Plan, design, execute, automate, report |
| Developer | Triage, fix, respond to escalations |
| Product Owner | Set priority, accept residual risk, approve deferrals |

## 11. Suspension and Resumption

**Suspend** testing if: the environment cannot be brought up; a Critical defect blocks a majority of test cases; or test data becomes unrecoverably corrupted.

**Resume** when: the blocking defect is fixed and verified, and the environment is reset from a known-good seed.
