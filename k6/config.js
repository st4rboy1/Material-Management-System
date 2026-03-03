/**
 * k6 load test shared configuration.
 *
 * Usage: k6 run k6/auth.js  (or any scenario file)
 *
 * Environment variables (override via -e or .env):
 *   BASE_URL   - Target API base URL (default: http://localhost:5000/api)
 *   TEST_EMAIL - Login email for authenticated scenarios
 *   TEST_PASS  - Login password
 */

export const BASE_URL = __ENV.BASE_URL || 'http://localhost:5000/api';
export const TEST_EMAIL = __ENV.TEST_EMAIL || 'admin@example.com';
export const TEST_PASS = __ENV.TEST_PASS || 'Admin@123';

/** Default options for smoke tests */
export const smokeOptions = {
  vus: 1,
  duration: '10s',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
};

/** Default options for load tests */
export const loadOptions = {
  stages: [
    { duration: '30s', target: 20 },   // ramp up
    { duration: '1m', target: 20 },    // sustain
    { duration: '30s', target: 0 },    // ramp down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<800', 'p(99)<2000'],
  },
};

/** Default options for stress tests */
export const stressOptions = {
  stages: [
    { duration: '30s', target: 50 },
    { duration: '1m', target: 100 },
    { duration: '30s', target: 200 },
    { duration: '1m', target: 200 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<3000'],
  },
};
