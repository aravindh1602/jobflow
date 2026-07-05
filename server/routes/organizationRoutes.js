const express = require('express');
const { body } = require('express-validator');
const organizationController = require('../controllers/organizationController');
const authMiddleware = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateRequest');

const router = express.Router();
router.use(authMiddleware);

router.post(
  '/',
  [body('name').notEmpty().withMessage('Organization name is required')],
  validateRequest,
  organizationController.createOrganization
);

router.get('/', organizationController.listOrganizations);

router.post(
  '/:orgId/members',
  [body('email').isEmail().withMessage('Valid email is required')],
  validateRequest,
  organizationController.addMember
);

module.exports = router;
