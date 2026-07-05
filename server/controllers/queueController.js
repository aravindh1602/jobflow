const queueModel = require('../models/queueModel');
const projectModel = require('../models/projectModel');
const { success, failure } = require('../utils/responseHelper');

async function createQueue(req, res, next) {
  try {
    const { projectId, name, concurrencyLimit } = req.body;
    const project = await projectModel.findById(projectId);
    if (!project) return failure(res, 'Project not found', 404);

    const queue = await queueModel.createQueue({ projectId, name, concurrencyLimit });
    return success(res, { queue }, 'Queue created', 201);
  } catch (err) {
    next(err);
  }
}

async function listQueues(req, res, next) {
  try {
    const { projectId } = req.params;
    const queues = await queueModel.listByProject(projectId);
    return success(res, { queues });
  } catch (err) {
    next(err);
  }
}

async function pauseQueue(req, res, next) {
  try {
    const { id } = req.params;
    await queueModel.setPaused(id, true);
    return success(res, {}, 'Queue paused');
  } catch (err) {
    next(err);
  }
}

async function resumeQueue(req, res, next) {
  try {
    const { id } = req.params;
    await queueModel.setPaused(id, false);
    return success(res, {}, 'Queue resumed');
  } catch (err) {
    next(err);
  }
}

async function queueStats(req, res, next) {
  try {
    const { id } = req.params;
    const stats = await queueModel.getStats(id);
    return success(res, { stats });
  } catch (err) {
    next(err);
  }
}

module.exports = { createQueue, listQueues, pauseQueue, resumeQueue, queueStats };
