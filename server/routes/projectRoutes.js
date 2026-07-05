const express = require('express');
const { body } = require('express-validator');
const projectController = require('../controllers/projectController');
const authMiddleware = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateRequest');

const router = express.Router();
router.use(authMiddleware);

router.post(
  '/',
  [
    body('orgId').isInt().withMessage('orgId must be an integer'),
    body('name').notEmpty().withMessage('Project name is required'),
  ],
  validateRequest,
  projectController.createProject
);

router.get('/org/:orgId', projectController.listProjects);
router.delete('/:id', projectController.deleteProject);

module.exports = router;
