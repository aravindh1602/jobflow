const db = require('../config/db');
const queueModel = require('../models/queueModel');
const jobModel = require('../models/jobModel');

// Given a queue, figure out how many *more* jobs it can run right now
// without exceeding its concurrency_limit, then claim that many.
async function dispatchForQueue(queueId, workerId) {
  const queue = await queueModel.findById(queueId);
  if (!queue || queue.is_paused) return [];

  const running = await jobModel.countRunning(queueId);
  const capacity = queue.concurrency_limit - running;
  if (capacity <= 0) return [];

  return jobModel.claimJobsForQueue(queueId, workerId, capacity);
}

// Iterate every active queue and claim eligible jobs for this worker.
async function dispatchAcrossAllQueues(workerId) {
  const [queues] = await db.query('SELECT id FROM queues WHERE is_paused = FALSE');
  const claimed = [];
  for (const q of queues) {
    const jobs = await dispatchForQueue(q.id, workerId);
    claimed.push(...jobs);
  }
  return claimed;
}

module.exports = { dispatchForQueue, dispatchAcrossAllQueues };
