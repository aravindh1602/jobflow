const db = require('../config/db');

async function createOrganization({ name, slug, ownerId }) {
  const [result] = await db.query(
    'INSERT INTO organizations (name, slug, owner_id) VALUES (?, ?, ?)',
    [name, slug, ownerId]
  );
  await db.query(
    'INSERT INTO org_members (org_id, user_id, role) VALUES (?, ?, ?)',
    [result.insertId, ownerId, 'admin']
  );
  return { id: result.insertId, name, slug, owner_id: ownerId };
}

async function listForUser(userId) {
  const [rows] = await db.query(
    `SELECT o.* FROM organizations o
     JOIN org_members m ON m.org_id = o.id
     WHERE m.user_id = ?
     ORDER BY o.created_at DESC`,
    [userId]
  );
  return rows;
}

async function findById(id) {
  const [rows] = await db.query('SELECT * FROM organizations WHERE id = ?', [id]);
  return rows[0] || null;
}

async function isMember(orgId, userId) {
  const [rows] = await db.query(
    'SELECT * FROM org_members WHERE org_id = ? AND user_id = ?',
    [orgId, userId]
  );
  return rows[0] || null;
}

async function addMember(orgId, userId, role = 'member') {
  await db.query(
    'INSERT IGNORE INTO org_members (org_id, user_id, role) VALUES (?, ?, ?)',
    [orgId, userId, role]
  );
}

module.exports = { createOrganization, listForUser, findById, isMember, addMember };
