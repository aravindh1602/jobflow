const logger = require('../utils/logger');
const { failure } = require('../utils/responseHelper');

function errorHandler(err, req, res, next) {
  logger.error(err.stack || err.message);
  const statusCode = err.statusCode || 500;
  failure(res, err.message || 'Internal server error', statusCode);
}

module.exports = errorHandler;
