const organizationModel = require('../models/organizationModel');
const userModel = require('../models/userModel');
const { success, failure } = require('../utils/responseHelper');

function slugify(name) {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

async function createOrganization(req, res, next) {
  try {
    const { name } = req.body;
    const slug = `${slugify(name)}-${Date.now().toString(36)}`;
    const org = await organizationModel.createOrganization({
      name,
      slug,
      ownerId: req.user.id,
    });
    return success(res, { organization: org }, 'Organization created', 201);
  } catch (err) {
    next(err);
  }
}

async function listOrganizations(req, res, next) {
  try {
    const orgs = await organizationModel.listForUser(req.user.id);
    return success(res, { organizations: orgs });
  } catch (err) {
    next(err);
  }
}

async function addMember(req, res, next) {
  try {
    const { orgId } = req.params;
    const { email, role } = req.body;

    const membership = await organizationModel.isMember(orgId, req.user.id);
    if (!membership || membership.role !== 'admin') {
      return failure(res, 'Only org admins can add members', 403);
    }

    const targetUser = await userModel.findByEmail(email);
    if (!targetUser) {
      return failure(res, 'No user found with that email', 404);
    }

    await organizationModel.addMember(orgId, targetUser.id, role || 'member');
    return success(res, {}, 'Member added');
  } catch (err) {
    next(err);
  }
}

module.exports = { createOrganization, listOrganizations, addMember };
