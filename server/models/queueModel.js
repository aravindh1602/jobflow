const db = require('../config/db');

async function createQueue({ projectId, name, concurrencyLimit }) {
  const [result] = await db.query(
    'INSERT INTO queues (project_id, name, concurrency_limit) VALUES (?, ?, ?)',
    [projectId, name, concurrencyLimit || 3]
  );
  return { id: result.insertId, project_id: projectId, name, concurrency_limit: concurrencyLimit || 3 };
}

async function listByProject(projectId) {
  const [rows] = await db.query(
    'SELECT * FROM queues WHERE project_id = ? ORDER BY created_at DESC',
    [projectId]
  );
  return rows;
}

async function findById(id) {
  const [rows] = await db.query('SELECT * FROM queues WHERE id = ?', [id]);
  return rows[0] || null;
}

async function setPaused(id, isPaused) {
  await db.query('UPDATE queues SET is_paused = ? WHERE id = ?', [isPaused, id]);
}

async function getStats(queueId) {
  const [rows] = await db.query(
    `SELECT status, COUNT(*) AS count FROM jobs WHERE queue_id = ? GROUP BY status`,
    [queueId]
  );
  const stats = { pending: 0, queued: 0, running: 0, completed: 0, failed: 0, cancelled: 0 };
  rows.forEach((r) => { stats[r.status] = r.count; });
  return stats;
}

module.exports = { createQueue, listByProject, findById, setPaused, getStats };
