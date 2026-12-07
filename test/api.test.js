process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-for-jest';
process.env.JWT_EXPIRES_IN = '1d';
process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';

const { PrismaClient } = require('@prisma/client');

const mockPrisma = {
  school: {
    findMany: jest.fn().mockResolvedValue([
      { id: 's1', name: 'University of Ibadan', shortName: 'UI', slug: 'ui', state: 'Oyo', city: 'Ibadan', type: 'UNIVERSITY' },
    ]),
    count: jest.fn().mockResolvedValue(1),
    findFirst: jest.fn().mockResolvedValue({ id: 's1', name: 'University of Ibadan', shortName: 'UI', slug: 'ui', state: 'Oyo', city: 'Ibadan', type: 'UNIVERSITY', isActive: true }),
  },
  user: {
    findUnique: jest.fn().mockResolvedValue(null),
    findFirst: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({
      id: 'u1', phone: '08123456789', name: 'Test Student', email: null, role: 'STUDENT',
      schoolId: 's1', department: 'CS', studentId: 'U1', isVerified: false, createdAt: new Date(),
      school: { id: 's1', name: 'University of Ibadan', shortName: 'UI' },
    }),
  },
  $disconnect: jest.fn(),
};

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn(() => mockPrisma),
}));

const request = require('supertest');
const app = require('../app');

describe('Health', () => {
  it('GET /api/health returns 200', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('OK');
  });
});

describe('Auth', () => {
  it('POST /api/auth/register creates a student', async () => {
    const res = await request(app).post('/api/auth/register').send({
      phone: '08123456789',
      password: 'testpass123',
      name: 'Test Student',
      schoolId: 'UI',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.token).toBeTruthy();
  });

  it('POST /api/auth/register rejects missing fields', async () => {
    const res = await request(app).post('/api/auth/register').send({ phone: '08123456789' });
    expect(res.status).toBe(400);
  });

  it('POST /api/auth/login with bad creds returns 401', async () => {
    const res = await request(app).post('/api/auth/login').send({ phone: '0000', password: 'x' });
    expect(res.status).toBe(401);
  });

  it('GET /api/auth/profile without token returns 401', async () => {
    const res = await request(app).get('/api/auth/profile');
    expect(res.status).toBe(401);
  });
});

describe('Schools', () => {
  it('GET /api/schools returns list', async () => {
    const res = await request(app).get('/api/schools');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.meta.total).toBe(1);
  });
});

describe('Security', () => {
  it('GET /api/services/my-requests without token returns 401', async () => {
    const res = await request(app).get('/api/services/my-requests');
    expect(res.status).toBe(401);
  });

  it('GET /api/admin/dashboard as student returns 403', async () => {
    // generate a student token manually using jwt
    const jwt = require('jsonwebtoken');
    const token = jwt.sign({ id: 'u1', phone: '08123456789', role: 'STUDENT', schoolId: 's1', name: 'Test' }, process.env.JWT_SECRET);
    const res = await request(app).get('/api/admin/dashboard').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });
});