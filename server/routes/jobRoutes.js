const express = require('express');
const { body } = require('express-validator');
const jobController = require('../controllers/jobController');
const authMiddleware = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateRequest');

const router = express.Router();
router.use(authMiddleware);

router.post(
  '/',
  [
    body('queueId').isInt().withMessage('queueId must be an integer'),
    body('type').notEmpty().withMessage('Job type is required'),
  ],
  validateRequest,
  jobController.submitJob
);

router.get('/queue/:queueId', jobController.listJobs);
router.get('/:id', jobController.getJob);
router.post('/:id/cancel', jobController.cancelJob);
router.post('/:id/retry', jobController.retryJob);

module.exports = router;
