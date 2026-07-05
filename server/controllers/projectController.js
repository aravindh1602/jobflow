const projectModel = require('../models/projectModel');
const organizationModel = require('../models/organizationModel');
const { success, failure } = require('../utils/responseHelper');

async function ensureMember(orgId, userId) {
  const membership = await organizationModel.isMember(orgId, userId);
  return !!membership;
}

async function createProject(req, res, next) {
  try {
    const { orgId, name, description } = req.body;
    if (!(await ensureMember(orgId, req.user.id))) {
      return failure(res, 'You are not a member of this organization', 403);
    }
    const project = await projectModel.createProject({ orgId, name, description });
    return success(res, { project }, 'Project created', 201);
  } catch (err) {
    next(err);
  }
}

async function listProjects(req, res, next) {
  try {
    const { orgId } = req.params;
    if (!(await ensureMember(orgId, req.user.id))) {
      return failure(res, 'You are not a member of this organization', 403);
    }
    const projects = await projectModel.listByOrg(orgId);
    return success(res, { projects });
  } catch (err) {
    next(err);
  }
}

async function deleteProject(req, res, next) {
  try {
    const { id } = req.params;
    const project = await projectModel.findById(id);
    if (!project) return failure(res, 'Project not found', 404);
    if (!(await ensureMember(project.org_id, req.user.id))) {
      return failure(res, 'You are not a member of this organization', 403);
    }
    await projectModel.deleteProject(id);
    return success(res, {}, 'Project deleted');
  } catch (err) {
    next(err);
  }
}

module.exports = { createProject, listProjects, deleteProject };
