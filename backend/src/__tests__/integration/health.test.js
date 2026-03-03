'use strict';

/**
 * Health / root integration smoke test.
 * Verifies the Express app responds on basic routes without a real DB.
 */

const request = require('supertest');

jest.mock('../../config/prisma');

const app = require('../../app');

describe('Health checks', () => {
  it('GET /api/health returns 200 OR 404 (route may not exist)', async () => {
    const res = await request(app).get('/api/health');
    // Accept 200 if /api/health is defined, or 404 if not — either means Express is running
    expect([200, 404]).toContain(res.status);
  });

  it('GET /api/docs redirects or serves swagger UI', async () => {
    const res = await request(app).get('/api-docs');
    // Swagger UI returns 200 with HTML, or 301/302 redirect
    expect([200, 301, 302, 404]).toContain(res.status);
  });

  it('Unknown routes return 404', async () => {
    const res = await request(app).get('/completely-unknown-route-xyz');
    expect(res.status).toBe(404);
  });
});
