/**
 * k6 load test — Authentication endpoints.
 *
 * Tests:
 *   POST /api/auth/login  (valid + invalid credentials)
 *   GET  /api/auth/me     (authenticated)
 *
 * Usage:
 *   k6 run k6/auth.js
 *   k6 run k6/auth.js --env BASE_URL=https://your-api.com/api
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';
import { BASE_URL, TEST_EMAIL, TEST_PASS, loadOptions } from './config.js';

export const options = loadOptions;

const loginFailRate = new Rate('login_failures');

export function setup() {
  // Login once to get a valid token for the /me tests
  const res = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email: TEST_EMAIL, password: TEST_PASS }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  check(res, {
    'setup login successful': (r) => r.status === 200,
  });

  const body = JSON.parse(res.body);
  return { token: body.token || null };
}

export default function (data) {
  const headers = { 'Content-Type': 'application/json' };
  const authHeaders = { ...headers, Authorization: `Bearer ${data.token}` };

  // 1. Valid login
  {
    const res = http.post(
      `${BASE_URL}/auth/login`,
      JSON.stringify({ email: TEST_EMAIL, password: TEST_PASS }),
      { headers }
    );

    const ok = check(res, {
      'login 200': (r) => r.status === 200,
      'login has token': (r) => JSON.parse(r.body).token !== undefined,
    });
    loginFailRate.add(!ok);
  }

  sleep(0.5);

  // 2. Invalid login (should be fast 401)
  {
    const res = http.post(
      `${BASE_URL}/auth/login`,
      JSON.stringify({ email: 'nobody@example.com', password: 'wrong' }),
      { headers }
    );

    check(res, {
      'invalid login 401': (r) => r.status === 401,
    });
  }

  sleep(0.5);

  // 3. GET /me with valid token
  if (data.token) {
    const res = http.get(`${BASE_URL}/auth/me`, { headers: authHeaders });
    check(res, {
      '/me 200': (r) => r.status === 200,
    });
  }

  sleep(1);
}
