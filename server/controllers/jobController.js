const jobModel = require('../models/jobModel');
const jobLogModel = require('../models/jobLogModel');
const queueModel = require('../models/queueModel');
const { success, failure } = require('../utils/responseHelper');

async function submitJob(req, res, next) {
  try {
    const { queueId, type, payload, priority, runAt, cronExpression, maxRetries } = req.body;

    const queue = await queueModel.findById(queueId);
    if (!queue) return failure(res, 'Queue not found', 404);

    const job = await jobModel.createJob({
      queueId,
      type,
      payload,
      priority,
      runAt: runAt || new Date(),
      cronExpression,
      maxRetries,
    });

    await jobLogModel.addLog(job.id, `Job created (type: ${type})`);

    const io = req.app.get('io');
    if (io) io.emit('job:created', job);

    return success(res, { job }, 'Job submitted', 201);
  } catch (err) {
    next(err);
  }
}

async function listJobs(req, res, next) {
  try {
    const { queueId } = req.params;
    const { status, limit, offset } = req.query;
    const jobs = await jobModel.listByQueue(queueId, { status, limit, offset });
    return success(res, { jobs });
  } catch (err) {
    next(err);
  }
}

async function getJob(req, res, next) {
  try {
    const { id } = req.params;
    const job = await jobModel.findById(id);
    if (!job) return failure(res, 'Job not found', 404);
    const logs = await jobLogModel.getLogs(id);
    return success(res, { job, logs });
  } catch (err) {
    next(err);
  }
}

async function cancelJob(req, res, next) {
  try {
    const { id } = req.params;
    const job = await jobModel.cancelJob(id);
    await jobLogModel.addLog(id, 'Job cancelled by user');
    return success(res, { job }, 'Job cancelled');
  } catch (err) {
    next(err);
  }
}

async function retryJob(req, res, next) {
  try {
    const { id } = req.params;
    const job = await jobModel.retryJob(id);
    await jobLogModel.addLog(id, 'Job manually retried');
    return success(res, { job }, 'Job re-queued');
  } catch (err) {
    next(err);
  }
}

module.exports = { submitJob, listJobs, getJob, cancelJob, retryJob };
