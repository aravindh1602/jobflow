const db = require('../config/db');

async function createProject({ orgId, name, description }) {
  const [result] = await db.query(
    'INSERT INTO projects (org_id, name, description) VALUES (?, ?, ?)',
    [orgId, name, description || null]
  );
  return { id: result.insertId, org_id: orgId, name, description };
}

async function listByOrg(orgId) {
  const [rows] = await db.query(
    'SELECT * FROM projects WHERE org_id = ? ORDER BY created_at DESC',
    [orgId]
  );
  return rows;
}

async function findById(id) {
  const [rows] = await db.query('SELECT * FROM projects WHERE id = ?', [id]);
  return rows[0] || null;
}

async function deleteProject(id) {
  await db.query('DELETE FROM projects WHERE id = ?', [id]);
}

module.exports = { createProject, listByOrg, findById, deleteProject };
