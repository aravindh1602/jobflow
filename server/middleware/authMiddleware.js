const { verifyToken } = require('../utils/jwt');
const { failure } = require('../utils/responseHelper');

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return failure(res, 'Authentication token missing', 401);
  }

  try {
    const decoded = verifyToken(token);
    req.user = decoded; // { id, email }
    next();
  } catch (err) {
    return failure(res, 'Invalid or expired token', 401);
  }
}

module.exports = authMiddleware;
