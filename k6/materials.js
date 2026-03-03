/**
 * k6 load test — Materials endpoints.
 *
 * Tests:
 *   GET /api/materials          (list with pagination)
 *   GET /api/materials/:id      (single material)
 *   GET /api/materials/low-stock
 *
 * Usage:
 *   k6 run k6/materials.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, TEST_EMAIL, TEST_PASS, loadOptions } from './config.js';

export const options = loadOptions;

export function setup() {
  const res = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email: TEST_EMAIL, password: TEST_PASS }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  check(res, { 'setup login ok': (r) => r.status === 200 });
  const body = JSON.parse(res.body);

  // Get a material ID to use in single-material tests
  let materialId = null;
  if (body.token) {
    const listRes = http.get(`${BASE_URL}/materials?limit=1`, {
      headers: { Authorization: `Bearer ${body.token}` },
    });
    if (listRes.status === 200) {
      const listBody = JSON.parse(listRes.body);
      materialId = listBody.data?.[0]?.id || null;
    }
  }

  return { token: body.token || null, materialId };
}

export default function (data) {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${data.token}`,
  };

  // 1. List all materials (page 1)
  {
    const res = http.get(`${BASE_URL}/materials?page=1&limit=20`, { headers });
    check(res, {
      'GET /materials 200': (r) => r.status === 200,
      'has data array': (r) => Array.isArray(JSON.parse(r.body).data),
      'has pagination': (r) => JSON.parse(r.body).pagination !== undefined,
    });
  }

  sleep(0.3);

  // 2. Get single material by ID
  if (data.materialId) {
    const res = http.get(`${BASE_URL}/materials/${data.materialId}`, { headers });
    check(res, {
      'GET /materials/:id 200': (r) => r.status === 200,
    });
  }

  sleep(0.3);

  // 3. Low-stock materials
  {
    const res = http.get(`${BASE_URL}/materials/low-stock`, { headers });
    check(res, {
      'GET /materials/low-stock 200': (r) => r.status === 200,
    });
  }

  sleep(1);
}
