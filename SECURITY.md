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

## CI Security Gates

The CI pipeline (.github/workflows/ci.yml) enforces:
- 
pm audit — builds fail on **high** or **critical** severity findings
- ESLint with eslint-plugin-security — flags dangerous code patterns
- Full test suite (backend Jest + frontend Vitest) must pass before merge

---

## References

- [npm audit documentation](https://docs.npmjs.com/cli/v10/commands/npm-audit)
- [GitHub Dependabot documentation](https://docs.github.com/en/code-security/dependabot)
- [OWASP Node.js Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Nodejs_Security_Cheat_Sheet.html)
- [Helmet.js documentation](https://helmetjs.github.io/)
- [Prisma security considerations](https://www.prisma.io/docs/concepts/components/prisma-client/raw-database-access#sql-injection-prevention)
