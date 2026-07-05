const express = require('express');
const { body } = require('express-validator');
const queueController = require('../controllers/queueController');
const authMiddleware = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateRequest');

const router = express.Router();
router.use(authMiddleware);

router.post(
  '/',
  [
    body('projectId').isInt().withMessage('projectId must be an integer'),
    body('name').notEmpty().withMessage('Queue name is required'),
  ],
  validateRequest,
  queueController.createQueue
);

router.get('/project/:projectId', queueController.listQueues);
router.post('/:id/pause', queueController.pauseQueue);
router.post('/:id/resume', queueController.resumeQueue);
router.get('/:id/stats', queueController.queueStats);

module.exports = router;
