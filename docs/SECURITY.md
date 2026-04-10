# Security Policy

## Overview

This document describes how to manage security vulnerabilities in the Material Management System, including how to detect them, how to respond, and how to keep dependencies up to date.

---

## Supported Versions

| Version | Supported |
|---------|-----------|
| Latest (main) | ✅ |
| Previous releases | ❌ (patch and upgrade to latest) |

Only the latest version on the main branch receives security patches.

---

## Reporting a Vulnerability

If you discover a security vulnerability in this project, **do not open a public GitHub issue**.

Please report it privately by emailing the maintainers or using [GitHub's private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing/privately-reporting-a-security-vulnerability).

**Include in your report:**
- Description of the vulnerability
- Steps to reproduce
- Potential impact
- Suggested fix (if known)

You will receive a response within **72 hours**. If the vulnerability is confirmed, a patch will be released as soon as possible.

---

## Dependency Vulnerability Management

### How to Detect Vulnerabilities

This project uses **npm audit** to scan for known vulnerabilities in dependencies.

#### Run a vulnerability scan
```bash
# From the project root
npm audit

# Backend only
cd backend && npm audit

# Frontend only
cd frontend && npm audit
```

**Severity levels returned by npm audit:**
| Level | Action Required |
|-------|----------------|
| critical | Fix immediately — block PRs |
| high | Fix within 1–2 days |
| moderate | Fix within 1 week |
| low | Address in next scheduled maintenance |

#### GitHub Dependabot Alerts

The repository has **Dependabot** enabled. It automatically:
- Scans dependencies on every push to main
- Opens Dependabot alerts in the **Security** tab for known CVEs
- Can open automated PRs for patch/minor version upgrades if Dependabot security updates are enabled

To review alerts: **GitHub → Security → Dependabot alerts**

---

### How to Fix Vulnerabilities

#### Step 1 — Auto-fix safe patches
```bash
npm audit fix
```
This upgrades transitive dependencies to the nearest non-vulnerable version within the existing version range. It will **not** break the API.

#### Step 2 — Review breaking changes (major version bumps)
```bash
npm audit fix --force
```
> ⚠️ Use with caution. --force allows major version bumps which may contain breaking changes. Always run the test suite after.

#### Step 3 — Manually update a specific package
```bash
npm install <package>@<safe-version>
```
Example: 
pm install minimatch@9.0.5

#### Step 4 — Verify nothing is broken
```bash
cd backend && npm test      # 109+ Jest tests must pass
cd frontend && npm test     # Vitest tests must pass
npm run lint                # ESLint must pass with 0 errors
```

#### Step 5 — Remove unused vulnerable packages

If a package is listed in package.json but is **never imported** in the codebase, remove it entirely:
```bash
grep -r "require('multer')" backend/src    # Check if used
npm uninstall multer                       # Remove if not used
```

---

### How to Keep Dependencies Updated

#### Regular maintenance (recommended: monthly)
```bash
# Check for outdated packages
npm outdated

# Update all packages within semver range
npm update

# After updating, always verify
npm audit
npm test
```

#### Using npm-check-updates (upgrade beyond semver range)
```bash
npx npm-check-updates -u   # Updates package.json to latest versions
npm install                 # Installs new versions
npm test                    # Verify nothing broke
```

#### Commit the lock file with every dependency change
```bash
git add package.json package-lock.json
git commit -m "chore(deps): update dependencies"
```

> **Critical**: Always commit package-lock.json alongside package.json. CI uses 
pm ci which reads the lock file exactly — if the lock file is missing or out of sync, CI will fail to install packages.

---

## Known Remediation History

| Date | Package | CVE / Issue | Resolution |
|------|---------|-------------|-----------|
| 2026-03-10 | xlsx@0.18.5 | Prototype Pollution | Replaced with exceljs@4.4.0 |
| 2026-03-10 | multer@1.4.5-lts.2 | DoS (CVE-2024-45296 + 3 others) | Removed — package was unused |
| 2026-03-10 | minimatch@3.1.3 | ReDoS (CVE-2022-3517) | Auto-fixed via 
pm audit fix |
| 2026-03-10 | eslint@8.x | High severity (transitive) | Upgraded to eslint@9.x |

---

## Security Best Practices for This Project

### Authentication & Authorization
- JWT tokens are signed with JWT_SECRET — store this in .env, never commit it
- Rate limiting is applied to /api/auth/* endpoints (express-rate-limit)
- Role-based access control enforced on all sensitive routes (dmin, manager, staff)
- Passwords are hashed with cryptjs (12 salt rounds)

### Input Validation
- All request bodies are validated with express-validator before reaching controllers
- SQL injection is prevented by Prisma's parameterized queries — **never** use raw SQL with user input

### HTTP Security Headers
- helmet is applied globally in pp.js — sets CSP, HSTS, X-Frame-Options, etc.

### Environment Variables
- Never commit .env files — they are in .gitignore
- Rotate JWT_SECRET immediately if it is ever exposed
- Use strong, randomly generated secrets: 
ode -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

### Audit Logging
- All create/update/delete operations are recorded in the AuditLog table via uditLog() utility
- Review audit logs to detect unauthorized access patterns

---

## CI/CD Security Standards

The project enforces comprehensive security gates across three dedicated workflows:

### 1. Continuous Integration (.github/workflows/ci.yml)
**Runs on:** Every PR to main + every push to main/feature/fix branches

- **Linting:** Prettier + ESLint (frontend & backend) — catches code style and security anti-patterns
- **Type Checking:** TypeScript strict mode + Prisma schema validation — eliminates entire classes of bugs
- **Unit Tests:** Backend Jest (23+ tests) + Frontend Vitest (12+ tests) — ensures functionality before merge
- **Build Validation:** Full frontend build with TypeScript compilation — catches build-time errors
- **Concurrency:** Cancels previous runs on feature branches (fast feedback), but **never cancels on main** (ensures all security checks complete)

### 2. Secret Scanning (.github/workflows/gitleaks.yml)
**Runs on:** Every PR + every push to main + weekly scheduled scan

- **Detects:** API keys, tokens, passwords, database credentials, SSH keys
- **Scope:** Scans entire git history (including commits before this project started)
- **Action:** Fails the build if any secrets are detected
- **Metadata:** Posts detailed findings to PR comments with remediation steps

### 3. Dependency Vulnerability Scanning (.github/workflows/trivy.yml)
**Runs on:** Every PR + every push to main + weekly scheduled scan

- **Detects:** Known CVEs in npm dependencies (frontend + backend node_modules)
- **Severity Threshold:** **Fails the build on CRITICAL or HIGH** severity vulnerabilities
- **Scanners:** Runs both vulnerability + built-in secret scanners
- **Reports:** Uploads SARIF results to GitHub Security tab for tracking
- **Dependencies Scanned:** All transitive dependencies in package-lock.json

### Branch Protection Requirements

To enforce all CI/CD security standards, enable **branch protection on main**:

1. Go to **Settings → Branches → Branch protection rules**
2. Create rule for branch name pattern: `main`
3. Enable:
   - ✅ **Require a pull request before merging** (dismiss stale PR approvals on push)
   - ✅ **Require approvals** (minimum 1 reviewer)
   - ✅ **Require status checks to pass before merging:**
     - `CI / Lint`
     - `CI / Type Check`
     - `CI / Backend Tests`
     - `CI / Frontend Tests`
     - `CI / Build`
     - `Gitleaks`
     - `Trivy`
   - ✅ **Require branches to be up to date before merging**
   - ✅ **Include administrators** (admins must also pass checks)
   - ✅ **Restrict who can push to matching branches** (optional: limit to admins)

### Security Check Timeline

**On every PR:**
- CI workflow: ~2-5 minutes (lint + typecheck + tests + build)
- Gitleaks scan: ~30 seconds
- Trivy scan: ~1-2 minutes
- **Total:** ~4-8 minutes before merge is permitted

**On main branch push (after squash/merge):**
- All checks **must complete** (no cancellation)
- Ensures production code quality gate is never bypassed

---

## References

- [npm audit documentation](https://docs.npmjs.com/cli/v10/commands/npm-audit)
- [GitHub Dependabot documentation](https://docs.github.com/en/code-security/dependabot)
- [OWASP Node.js Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Nodejs_Security_Cheat_Sheet.html)
- [Helmet.js documentation](https://helmetjs.github.io/)
- [Prisma security considerations](https://www.prisma.io/docs/concepts/components/prisma-client/raw-database-access#sql-injection-prevention)
