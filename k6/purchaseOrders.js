/**
 * k6 load test — Purchase Orders endpoints.
 *
 * Tests:
 *   GET  /api/purchase-orders        (list)
 *   GET  /api/purchase-orders/:id    (single PO)
 *
 * Usage:
 *   k6 run k6/purchaseOrders.js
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

  // Cache a PO ID for single-PO tests
  let poId = null;
  if (body.token) {
    const listRes = http.get(`${BASE_URL}/purchase-orders?limit=1`, {
      headers: { Authorization: `Bearer ${body.token}` },
    });
    if (listRes.status === 200) {
      const listBody = JSON.parse(listRes.body);
      poId = listBody.data?.[0]?.id || null;
    }
  }

  return { token: body.token || null, poId };
}

export default function (data) {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${data.token}`,
  };

  // 1. List purchase orders
  {
    const res = http.get(`${BASE_URL}/purchase-orders?page=1&limit=20`, { headers });
    check(res, {
      'GET /purchase-orders 200': (r) => r.status === 200,
      'has data array': (r) => Array.isArray(JSON.parse(r.body).data),
    });
  }

  sleep(0.3);

  // 2. Filter by status
  {
    const res = http.get(`${BASE_URL}/purchase-orders?status=pending`, { headers });
    check(res, {
      'GET /purchase-orders?status=pending 200': (r) => r.status === 200,
    });
  }

  sleep(0.3);

  // 3. Single PO
  if (data.poId) {
    const res = http.get(`${BASE_URL}/purchase-orders/${data.poId}`, { headers });
    check(res, {
      'GET /purchase-orders/:id 200': (r) => r.status === 200,
    });
  }

  sleep(1);
}
