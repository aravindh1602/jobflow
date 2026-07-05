const { validationResult } = require('express-validator');
const { failure } = require('../utils/responseHelper');

function validateRequest(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return failure(res, 'Validation failed', 422, errors.array());
  }
  next();
}

module.exports = validateRequest;
