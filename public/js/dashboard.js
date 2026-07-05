// Main dashboard logic: org/project/queue selection, job table, chart, modals.

let state = {
  orgs: [], projects: [], queues: [],
  currentOrgId: null, currentProjectId: null, currentQueueId: null,
  jobs: [], chart: null,
};

// ---------- Guard ----------
if (!getToken()) window.location.href = 'index.html';

document.getElementById('logout-btn').addEventListener('click', () => {
  clearToken();
  window.location.href = 'index.html';
});

// ---------- Init ----------
async function init() {
  try {
    const { user } = await Api.me();
    document.getElementById('current-user').textContent = user.name;
  } catch {
    clearToken();
    window.location.href = 'index.html';
    return;
  }
  await loadOrganizations();
}

async function loadOrganizations() {
  const { organizations } = await Api.listOrganizations();
  state.orgs = organizations;
  const select = document.getElementById('org-select');
  select.innerHTML = organizations.map((o) => `<option value="${o.id}">${o.name}</option>`).join('');
  if (organizations.length) {
    state.currentOrgId = organizations[0].id;
    select.value = state.currentOrgId;
    await loadProjects();
  }
}

async function loadProjects() {
  const orgId = document.getElementById('org-select').value;
  state.currentOrgId = orgId;
  if (!orgId) return;
  const { projects } = await Api.listProjects(orgId);
  state.projects = projects;
  const select = document.getElementById('project-select');
  select.innerHTML = projects.map((p) => `<option value="${p.id}">${p.name}</option>`).join('');
  if (projects.length) {
    state.currentProjectId = projects[0].id;
    select.value = state.currentProjectId;
    await loadQueues();
  } else {
    document.getElementById('queue-select').innerHTML = '';
    state.currentQueueId = null;
  }
}

async function loadQueues() {
  const projectId = document.getElementById('project-select').value;
  state.currentProjectId = projectId;
  if (!projectId) return;
  const { queues } = await Api.listQueues(projectId);
  state.queues = queues;
  const select = document.getElementById('queue-select');
  select.innerHTML = queues.map((q) => `<option value="${q.id}">${q.name}</option>`).join('');
  if (queues.length) {
    state.currentQueueId = queues[0].id;
    select.value = state.currentQueueId;
    await refreshAll();
  }
}

document.getElementById('org-select').addEventListener('change', loadProjects);
document.getElementById('project-select').addEventListener('change', loadQueues);
document.getElementById('queue-select').addEventListener('change', (e) => {
  state.currentQueueId = e.target.value;
  refreshAll();
});

// ---------- Stats + Chart ----------
function ensureChart() {
  if (state.chart) return state.chart;

  // Chart.js loads from a CDN in dashboard.html. If that script was blocked
  // or failed to load, `Chart` won't exist yet — fail quietly here instead
  // of throwing, so it can't break unrelated things like job/queue creation.
  if (typeof Chart === 'undefined') {
    console.warn('Chart.js did not load — check the Network tab for chart.umd.min.js');
    return null;
  }

  const ctx = document.getElementById('statusChart');
  state.chart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['Pending', 'Queued', 'Running', 'Completed', 'Failed'],
      datasets: [{
        label: 'Jobs',
        data: [0, 0, 0, 0, 0],
        backgroundColor: ['#9ca3af', '#3b82f6', '#f59e0b', '#22c55e', '#ef4444'],
        borderRadius: 6,
      }],
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
    },
  });
  return state.chart;
}

async function refreshStats() {
  if (!state.currentQueueId) return;
  const { stats } = await Api.queueStats(state.currentQueueId);
  ['pending', 'queued', 'running', 'completed', 'failed'].forEach((status) => {
    const card = document.querySelector(`.stat-card[data-status="${status}"] .stat-value`);
    if (card) card.textContent = stats[status] || 0;
  });
  const chart = ensureChart();
  if (chart) {
    chart.data.datasets[0].data = [stats.pending, stats.queued, stats.running, stats.completed, stats.failed];
    chart.update();
  }
}

// ---------- Job table ----------
function statusBadge(status) {
  return `<span class="badge ${status}">${status}</span>`;
}

function renderJobs(jobs) {
  const tbody = document.getElementById('job-table-body');
  if (!jobs.length) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:#9ca3af; font-family: var(--sans);">No jobs yet — submit one to get started.</td></tr>`;
    return;
  }
  tbody.innerHTML = jobs.map((job) => `
    <tr>
      <td>#${job.id}</td>
      <td>${job.type}</td>
      <td>${job.priority}</td>
      <td>${statusBadge(job.status)}</td>
      <td>${job.attempts}/${job.max_retries}</td>
      <td>${new Date(job.run_at).toLocaleString()}</td>
      <td class="actions-cell">
        ${job.status === 'pending' ? `<button class="btn-secondary" onclick="cancelJob(${job.id})">Cancel</button>` : ''}
        ${job.status === 'failed' ? `<button class="btn-secondary" onclick="retryJob(${job.id})">Retry</button>` : ''}
      </td>
    </tr>
  `).join('');
}

async function refreshJobs() {
  if (!state.currentQueueId) return;
  const status = document.getElementById('status-filter').value;
  const { jobs } = await Api.listJobs(state.currentQueueId, status);
  state.jobs = jobs;
  renderJobs(jobs);
}

document.getElementById('status-filter').addEventListener('change', refreshJobs);

async function refreshAll() {
  // allSettled on purpose: if one of these fails (e.g. a chart/network hiccup),
  // it must not reject the whole refreshAll() call and bubble into unrelated
  // callers like the "create queue" form handler.
  const results = await Promise.allSettled([refreshStats(), refreshJobs()]);
  results.forEach((r) => {
    if (r.status === 'rejected') console.error('Dashboard refresh error:', r.reason);
  });
}

window.cancelJob = async (id) => {
  await Api.cancelJob(id);
  refreshAll();
};

window.retryJob = async (id) => {
  await Api.retryJob(id);
  refreshAll();
};

// ---------- Queue pause/resume ----------
document.getElementById('pause-queue-btn').addEventListener('click', async () => {
  if (state.currentQueueId) { await Api.pauseQueue(state.currentQueueId); refreshAll(); }
});
document.getElementById('resume-queue-btn').addEventListener('click', async () => {
  if (state.currentQueueId) { await Api.resumeQueue(state.currentQueueId); refreshAll(); }
});

// ---------- New Job modal ----------
const jobModal = document.getElementById('job-modal');
document.getElementById('new-job-btn').addEventListener('click', () => jobModal.classList.remove('hidden'));
document.getElementById('job-cancel-btn').addEventListener('click', () => jobModal.classList.add('hidden'));

document.getElementById('job-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = document.getElementById('job-form-msg');
  msg.textContent = '';
  try {
    const type = document.getElementById('job-type').value;
    const priority = document.getElementById('job-priority').value;
    const payloadRaw = document.getElementById('job-payload').value;
    const runAtRaw = document.getElementById('job-run-at').value;
    const maxRetries = Number(document.getElementById('job-max-retries').value);

    let payload;
    try { payload = JSON.parse(payloadRaw || '{}'); }
    catch { throw new Error('Payload must be valid JSON'); }

    await Api.submitJob({
      queueId: state.currentQueueId,
      type,
      priority,
      payload,
      runAt: runAtRaw ? new Date(runAtRaw).toISOString().slice(0, 19).replace('T', ' ') : undefined,
      maxRetries,
    });

    jobModal.classList.add('hidden');
    refreshAll();
  } catch (err) {
    msg.textContent = err.message;
  }
});

// ---------- New Org/Project/Queue modal (generic) ----------
const entityModal = document.getElementById('entity-modal');
let entityModalMode = null; // 'org' | 'project' | 'queue'

function openEntityModal(mode, title) {
  entityModalMode = mode;
  document.getElementById('entity-modal-title').textContent = title;
  document.getElementById('entity-name').value = '';
  document.getElementById('entity-form-msg').textContent = '';
  entityModal.classList.remove('hidden');
}

document.getElementById('new-org-btn').addEventListener('click', () => openEntityModal('org', 'New organization'));
document.getElementById('new-project-btn').addEventListener('click', () => openEntityModal('project', 'New project'));
document.getElementById('new-queue-btn').addEventListener('click', () => openEntityModal('queue', 'New queue'));
document.getElementById('entity-cancel-btn').addEventListener('click', () => entityModal.classList.add('hidden'));

document.getElementById('entity-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = document.getElementById('entity-form-msg');
  msg.textContent = '';
  const name = document.getElementById('entity-name').value.trim();
  try {
    if (entityModalMode === 'org') {
      await Api.createOrganization(name);
      await loadOrganizations();
    } else if (entityModalMode === 'project') {
      if (!state.currentOrgId) throw new Error('Select an organization first');
      await Api.createProject(state.currentOrgId, name);
      await loadProjects();
    } else if (entityModalMode === 'queue') {
      if (!state.currentProjectId) throw new Error('Select a project first');
      await Api.createQueue(state.currentProjectId, name);
      await loadQueues();
    }
    entityModal.classList.add('hidden');
  } catch (err) {
    msg.textContent = err.message;
  }
});

// ---------- Live updates ----------
SocketBus.on('job:created', () => refreshAll());
SocketBus.on('scheduler:promoted', () => refreshAll());
SocketBus.on('scheduler:reclaimed', () => refreshAll());

// Fallback polling: workers run in a separate process and update the DB
// directly, so we also poll periodically to reflect job completions/failures.
setInterval(refreshAll, 3000);

init();