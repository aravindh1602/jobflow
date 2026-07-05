require('dotenv').config();

const required = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET'];
const missing = required.filter((key) => !process.env[key]);

if (missing.length) {
  console.warn(`[env] Warning: missing environment variables: ${missing.join(', ')}`);
}

module.exports = {
  port: process.env.PORT || 5000,
  jwtSecret: process.env.JWT_SECRET || 'dev_secret_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  schedulerIntervalMs: Number(process.env.SCHEDULER_INTERVAL_MS || 3000),
  workerPollIntervalMs: Number(process.env.WORKER_POLL_INTERVAL_MS || 2000),
  staleLockTimeoutMs: Number(process.env.STALE_LOCK_TIMEOUT_MS || 60000),
};
