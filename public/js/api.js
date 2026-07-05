// Thin wrapper around fetch() that attaches the JWT and unwraps { success, data, message }
const API_BASE = '/api';

function getToken() {
  return localStorage.getItem('jobflow_token');
}

function setToken(token) {
  localStorage.setItem('jobflow_token', token);
}

function clearToken() {
  localStorage.removeItem('jobflow_token');
}

async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const json = await res.json().catch(() => ({}));

  if (!res.ok || json.success === false) {
    const message = json.message || `Request failed (${res.status})`;
    throw new Error(message);
  }

  return json.data;
}

const Api = {
  register: (name, email, password) => api('/auth/register', { method: 'POST', body: { name, email, password } }),
  login: (email, password) => api('/auth/login', { method: 'POST', body: { email, password } }),
  me: () => api('/auth/me'),

  listOrganizations: () => api('/organizations'),
  createOrganization: (name) => api('/organizations', { method: 'POST', body: { name } }),

  listProjects: (orgId) => api(`/projects/org/${orgId}`),
  createProject: (orgId, name) => api('/projects', { method: 'POST', body: { orgId, name } }),

  listQueues: (projectId) => api(`/queues/project/${projectId}`),
  createQueue: (projectId, name) => api('/queues', { method: 'POST', body: { projectId, name } }),
  pauseQueue: (id) => api(`/queues/${id}/pause`, { method: 'POST' }),
  resumeQueue: (id) => api(`/queues/${id}/resume`, { method: 'POST' }),
  queueStats: (id) => api(`/queues/${id}/stats`),

  listJobs: (queueId, status) => api(`/jobs/queue/${queueId}${status ? `?status=${status}` : ''}`),
  submitJob: (payload) => api('/jobs', { method: 'POST', body: payload }),
  cancelJob: (id) => api(`/jobs/${id}/cancel`, { method: 'POST' }),
  retryJob: (id) => api(`/jobs/${id}/retry`, { method: 'POST' }),
};
