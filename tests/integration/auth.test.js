// Integration test hitting the real Express app with an in-memory-like flow.
// Requires a MySQL test database configured via .env before running.
const request = require('supertest');
const app = require('../../server/app');

describe('POST /api/auth/register + /api/auth/login', () => {
  const testEmail = `test_${Date.now()}@example.com`;

  test('registers a new user', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: testEmail,
      password: 'Password123!',
    });
    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
  });

  test('rejects duplicate registration', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: testEmail,
      password: 'Password123!',
    });
    expect(res.statusCode).toBe(409);
  });

  test('logs in with correct credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: testEmail,
      password: 'Password123!',
    });
    expect(res.statusCode).toBe(200);
    expect(res.body.data.token).toBeDefined();
  });

  test('rejects login with wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: testEmail,
      password: 'WrongPassword',
    });
    expect(res.statusCode).toBe(401);
  });
});
