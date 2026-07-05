const db = require('../config/db');

async function createJob({ queueId, type, payload, priority, runAt, cronExpression, maxRetries }) {
  const [result] = await db.query(
    `INSERT INTO jobs (queue_id, type, payload, priority, status, run_at, cron_expression, max_retries)
     VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)`,
    [queueId, type, JSON.stringify(payload || {}), priority || 'normal', runAt, cronExpression || null, maxRetries || 3]
  );
  return findById(result.insertId);
}

async function findById(id) {
  const [rows] = await db.query('SELECT * FROM jobs WHERE id = ?', [id]);
  return rows[0] || null;
}

async function listByQueue(queueId, { status, limit = 50, offset = 0 } = {}) {
  let sql = 'SELECT * FROM jobs WHERE queue_id = ?';
  const params = [queueId];
  if (status) {
    sql += ' AND status = ?';
    params.push(status);
  }
  sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(Number(limit), Number(offset));
  const [rows] = await db.query(sql, params);
  return rows;
}

async function cancelJob(id) {
  await db.query(
    "UPDATE jobs SET status = 'cancelled' WHERE id = ? AND status = 'pending'",
    [id]
  );
  return findById(id);
}

async function retryJob(id) {
  await db.query(
    "UPDATE jobs SET status = 'pending', run_at = NOW(), locked_by = NULL, locked_at = NULL, error = NULL WHERE id = ? AND status = 'failed'",
    [id]
  );
  return findById(id);
}

// Move due 'pending' jobs to 'queued' -- used by the scheduler
async function promoteDueJobs() {
  const [result] = await db.query(
    "UPDATE jobs SET status = 'queued' WHERE status = 'pending' AND run_at <= NOW()"
  );
  return result.affectedRows;
}

// Atomically claim up to `limit` queued jobs for a queue, respecting concurrency.
// Uses UPDATE ... ORDER BY ... LIMIT then re-select, which is safe under MySQL's
// row-level locking as long as each worker calls this via a single connection.
async function claimJobsForQueue(queueId, workerId, limit) {
  const [queued] = await db.query(
    `SELECT id FROM jobs WHERE queue_id = ? AND status = 'queued'
     ORDER BY FIELD(priority, 'high', 'normal', 'low'), created_at ASC
     LIMIT ?`,
    [queueId, limit]
  );
  const claimed = [];
  for (const row of queued) {
    const [result] = await db.query(
      `UPDATE jobs SET status = 'running', locked_by = ?, locked_at = NOW(), attempts = attempts + 1
       WHERE id = ? AND status = 'queued'`,
      [workerId, row.id]
    );
    if (result.affectedRows === 1) {
      claimed.push(await findById(row.id));
    }
  }
  return claimed;
}

async function countRunning(queueId) {
  const [rows] = await db.query(
    "SELECT COUNT(*) AS count FROM jobs WHERE queue_id = ? AND status = 'running'",
    [queueId]
  );
  return rows[0].count;
}

async function completeJob(id, result) {
  await db.query(
    "UPDATE jobs SET status = 'completed', result = ?, locked_by = NULL, locked_at = NULL WHERE id = ?",
    [JSON.stringify(result || {}), id]
  );
  return findById(id);
}

async function failJob(id, errorMessage, maxRetries) {
  const job = await findById(id);
  const willRetry = job.attempts < maxRetries;
  await db.query(
    `UPDATE jobs SET status = ?, error = ?, locked_by = NULL, locked_at = NULL,
     run_at = ? WHERE id = ?`,
    [
      willRetry ? 'pending' : 'failed',
      errorMessage,
      willRetry ? new Date(Date.now() + backoffMs(job.attempts)) : job.run_at,
      id,
    ]
  );
  return findById(id);
}

function backoffMs(attempt) {
  return Math.min(30000, 1000 * 2 ** attempt); // exponential backoff, capped at 30s
}

// Reclaim jobs whose worker died mid-execution (stale lock)
async function reclaimStaleJobs(staleMs) {
  const [result] = await db.query(
    `UPDATE jobs SET status = 'queued', locked_by = NULL, locked_at = NULL
     WHERE status = 'running' AND locked_at < (NOW() - INTERVAL ? SECOND)`,
    [Math.floor(staleMs / 1000)]
  );
  return result.affectedRows;
}

module.exports = {
  createJob,
  findById,
  listByQueue,
  cancelJob,
  retryJob,
  promoteDueJobs,
  claimJobsForQueue,
  countRunning,
  completeJob,
  failJob,
  reclaimStaleJobs,
};
