'use strict';

const request = require('supertest');

jest.mock('../../config/prisma');
jest.mock('../../utils/auditLog');

const prisma = require('../../config/prisma');
const auditLog = require('../../utils/auditLog');
const { authHeader, mockUser } = require('../helpers/auth');
const app = require('../../app');

const bcrypt = require('bcryptjs');

// Pre-hash used across login tests
const HASHED_PASSWORD = bcrypt.hashSync('Password1!', 10);

describe('POST /api/auth/login', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    auditLog.mockResolvedValue(undefined);
    prisma.user.update.mockResolvedValue({}); // lastLogin update after login
  });

  it('returns 200 + token for valid credentials', async () => {
    const user = mockUser({ passwordHash: HASHED_PASSWORD });
    prisma.user.findUnique.mockResolvedValue(user);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'Password1!' });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user).toMatchObject({ username: 'testadmin' });
  });

  it('returns 401 for wrong password', async () => {
    const user = mockUser({ passwordHash: HASHED_PASSWORD });
    prisma.user.findUnique.mockResolvedValue(user);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'WrongPass1!' });

    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 401 for non-existent user', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@test.com', password: 'Password1!' });

    expect(res.status).toBe(401);
  });

  it('returns 403 for inactive user', async () => {
    const user = mockUser({ passwordHash: HASHED_PASSWORD, isActive: false });
    prisma.user.findUnique.mockResolvedValue(user);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.com', password: 'Password1!' });

    expect(res.status).toBe(403);
  });

  it('returns 400 when email is missing', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ password: 'Password1!' });

    expect(res.status).toBe(400);
  });
});

describe('GET /api/auth/me', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns 401 without token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('returns 401 with invalid token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer notavalidtoken');
    expect(res.status).toBe(401);
  });

  it('returns 200 with user profile for valid token', async () => {
    const user = mockUser();
    // Auth middleware + getMe both call prisma.user.findUnique
    prisma.user.findUnique.mockResolvedValue(user);

    const res = await request(app)
      .get('/api/auth/me')
      .set(authHeader());

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ username: 'testadmin' });
  });
});
