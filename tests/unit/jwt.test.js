const { signToken, verifyToken } = require('../../server/utils/jwt');

describe('jwt utils', () => {
  test('signs and verifies a token round-trip', () => {
    const token = signToken({ id: 1, email: 'test@example.com' });
    const decoded = verifyToken(token);
    expect(decoded.id).toBe(1);
    expect(decoded.email).toBe('test@example.com');
  });

  test('throws on invalid token', () => {
    expect(() => verifyToken('not-a-real-token')).toThrow();
  });
});
