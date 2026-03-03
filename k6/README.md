# k6 Load Tests

Performance and load tests for the Material Management System API using [k6](https://k6.io/).

## Prerequisites

Install k6:
- **Windows:** `winget install k6` or download from https://github.com/grafana/k6/releases
- **macOS:** `brew install k6`
- **Linux:** `sudo apt install k6` or use the official install script

## Scripts

| File | Tests |
|------|-------|
| `auth.js` | Login (valid/invalid), GET /me |
| `materials.js` | List materials, single material, low-stock |
| `purchaseOrders.js` | List POs, filter by status, single PO |

## Usage

```bash
# Smoke test (1 VU, 10s)
k6 run k6/auth.js --env BASE_URL=http://localhost:5000/api

# Load test (uses built-in stages: ramp 0→20 VUs, sustain, ramp down)
k6 run k6/materials.js

# Custom parameters
k6 run k6/materials.js \
  --env BASE_URL=http://localhost:5000/api \
  --env TEST_EMAIL=admin@example.com \
  --env TEST_PASS=Admin@123

# Override options for a quick smoke
k6 run k6/auth.js --vus 1 --duration 10s

# Run stress test with custom stage override
k6 run k6/materials.js --stage 10s:50,1m:100,10s:0
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `BASE_URL` | `http://localhost:5000/api` | Backend API base URL |
| `TEST_EMAIL` | `admin@example.com` | Login email |
| `TEST_PASS` | `Admin@123` | Login password |

## Thresholds (default load profile)

- `http_req_failed` < 1%
- `p(95)` response time < 800ms
- `p(99)` response time < 2000ms

## CI Integration

k6 tests are **not** run in the standard CI pipeline (they require a running app with seed data). Run them manually against staging or production:

```bash
k6 run k6/auth.js --env BASE_URL=https://your-staging-api.com/api
```

For automated performance regression testing, consider [Grafana k6 Cloud](https://grafana.com/products/cloud/k6/) or a dedicated performance testing pipeline.
