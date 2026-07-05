const db = require('../config/db');

async function addLog(jobId, message, level = 'info') {
  await db.query(
    'INSERT INTO job_logs (job_id, message, level) VALUES (?, ?, ?)',
    [jobId, message, level]
  );
}

async function getLogs(jobId) {
  const [rows] = await db.query(
    'SELECT * FROM job_logs WHERE job_id = ? ORDER BY created_at ASC',
    [jobId]
  );
  return rows;
}

module.exports = { addLog, getLogs };
