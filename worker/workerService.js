const os = require('os');
const db = require('../server/config/db');
const jobModel = require('../server/models/jobModel');
const jobLogModel = require('../server/models/jobLogModel');
const { dispatchAcrossAllQueues } = require('../server/services/dispatcher.service');
const logger = require('../server/utils/logger');

const handlers = {
  send_email: require('./handlers/sendEmail'),
  resize_image: require('./handlers/resizeImage'),
  generate_report: require('./handlers/generateReport'),
};

const workerId = `worker-${os.hostname()}-${process.pid}`;

async function registerWorker() {
  await db.query(
    `INSERT INTO workers (id, name, status) VALUES (?, ?, 'online')
     ON DUPLICATE KEY UPDATE status = 'online', last_heartbeat = NOW()`,
    [workerId, workerId]
  );
}

async function heartbeat() {
  await db.query(
    `UPDATE workers SET last_heartbeat = NOW(), status = 'online' WHERE id = ?`,
    [workerId]
  );
}

async function executeJob(job) {
  const handler = handlers[job.type];
  logger.info(`[${workerId}] Running job #${job.id} (${job.type})`);
  await jobLogModel.addLog(job.id, `Picked up by ${workerId}`);

  if (!handler) {
    const message = `No handler registered for job type "${job.type}"`;
    await jobLogModel.addLog(job.id, message, 'error');
    return jobModel.failJob(job.id, message, job.max_retries);
  }

  try {
    const payload = typeof job.payload === 'string' ? JSON.parse(job.payload) : job.payload;
    const result = await handler(payload);
    await jobLogModel.addLog(job.id, `Completed successfully`);
    return jobModel.completeJob(job.id, result);
  } catch (err) {
    await jobLogModel.addLog(job.id, `Failed: ${err.message}`, 'error');
    return jobModel.failJob(job.id, err.message, job.max_retries);
  }
}

async function pollOnce() {
  const jobs = await dispatchAcrossAllQueues(workerId);
  if (jobs.length === 0) return;

  // Execute claimed jobs concurrently (each job is independent work)
  await Promise.all(jobs.map((job) => executeJob(job)));
}

async function start(pollIntervalMs) {
  await registerWorker();
  logger.info(`Worker started: ${workerId} (polling every ${pollIntervalMs}ms)`);

  setInterval(() => {
    heartbeat().catch((err) => logger.error('Heartbeat failed:', err.message));
  }, 10000);

  setInterval(() => {
    pollOnce().catch((err) => logger.error('Poll cycle failed:', err.message));
  }, pollIntervalMs);
}

module.exports = { start, workerId };
