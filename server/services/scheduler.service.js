const cron = require('node-cron');
const jobModel = require('../models/jobModel');
const logger = require('../utils/logger');
const { schedulerIntervalMs, staleLockTimeoutMs } = require('../config/env');

// Runs continuously: promotes 'pending' jobs whose run_at has arrived to 'queued',
// and reclaims jobs stuck 'running' because their worker died.
function startScheduler(io) {
  const intervalSeconds = Math.max(1, Math.round(schedulerIntervalMs / 1000));

  cron.schedule(`*/${intervalSeconds} * * * * *`, async () => {
    try {
      const promoted = await jobModel.promoteDueJobs();
      if (promoted > 0) {
        logger.info(`Scheduler: promoted ${promoted} job(s) to queued`);
        if (io) io.emit('scheduler:promoted', { count: promoted });
      }

      const reclaimed = await jobModel.reclaimStaleJobs(staleLockTimeoutMs);
      if (reclaimed > 0) {
        logger.warn(`Scheduler: reclaimed ${reclaimed} stale job(s) from dead workers`);
        if (io) io.emit('scheduler:reclaimed', { count: reclaimed });
      }
    } catch (err) {
      logger.error('Scheduler tick failed:', err.message);
    }
  });

  logger.info(`Scheduler started (tick every ${intervalSeconds}s)`);
}

module.exports = { startScheduler };
