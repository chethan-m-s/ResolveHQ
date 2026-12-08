import { apiRequest, clearSession, getToken } from "/static/js/api.js";

const STATUS_LABELS = {
  OPEN: "Open",
  IN_PROGRESS: "In Progress",
  RESOLVED: "Resolved",
};

const state = {
  user: null,
  incidents: [],
  filters: {
    status: "",
    severity: "",
    search: "",
  },
  editingId: null,
  selectedIncidentId: null,
};

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}

function formatTimestamp(isoString) {
  if (!isoString) return "-";
  const date = new Date(isoString);
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function showPageAlert(message, type = "error") {
  const alertEl = document.getElementById("dashboard-alert");
  alertEl.textContent = message;
  alertEl.className = `alert alert-${type}`;
}

function clearPageAlert() {
  const alertEl = document.getElementById("dashboard-alert");
  alertEl.textContent = "";
  alertEl.className = "alert hidden";
}

function statusBadgeHtml(status) {
  const label = STATUS_LABELS[status] || status;
  return `<span class="badge badge-status-${escapeHtml(status)}">${escapeHtml(label)}</span>`;
}

function severityBadgeHtml(severity) {
  return `<span class="badge badge-sev-${escapeHtml(severity)}"><span class="sev-dot"></span>${escapeHtml(severity)}</span>`;
}

async function loadCurrentUser() {
  const user = await apiRequest("/api/v1/auth/me", { method: "GET" });
  state.user = user;
  document.getElementById("user-name").textContent = user.full_name;
  document.getElementById("user-email").textContent = user.email;
}

async function loadSummary() {
  const summary = await apiRequest("/api/v1/dashboard/summary", { method: "GET" });

  document.getElementById("stat-total").textContent = summary.total;
  document.getElementById("stat-open").textContent = summary.open;
  document.getElementById("stat-progress").textContent = summary.in_progress;
  document.getElementById("stat-resolved").textContent = summary.resolved;

  document.getElementById("nav-count-all").textContent = summary.total;
  document.getElementById("nav-count-open").textContent = summary.open;
  document.getElementById("nav-count-progress").textContent = summary.in_progress;
  document.getElementById("nav-count-resolved").textContent = summary.resolved;

  const sev = summary.by_severity || {};
  document.getElementById("sev-count-LOW").textContent = sev.LOW ?? 0;
  document.getElementById("sev-count-MEDIUM").textContent = sev.MEDIUM ?? 0;
  document.getElementById("sev-count-HIGH").textContent = sev.HIGH ?? 0;
  document.getElementById("sev-count-CRITICAL").textContent = sev.CRITICAL ?? 0;
}

async function loadIncidents() {
  const params = new URLSearchParams();
  if (state.filters.status) params.set("status", state.filters.status);
  if (state.filters.severity) params.set("severity", state.filters.severity);
  if (state.filters.search.trim()) params.set("search", state.filters.search.trim());

  const query = params.toString();
  const path = query ? `/api/v1/incidents?${query}` : "/api/v1/incidents";
  state.incidents = await apiRequest(path, { method: "GET" });
  renderIncidentsTable();
}

function renderIncidentsTable() {
  const tbody = document.getElementById("incidents-tbody");
  const emptyState = document.getElementById("empty-state");
  const tableWrap = document.getElementById("table-wrap");

  if (state.incidents.length === 0) {
    tbody.innerHTML = "";
    tableWrap.classList.add("hidden");
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");
  tableWrap.classList.remove("hidden");

  tbody.innerHTML = state.incidents
    .map(
      (inc) => `
      <tr>
        <td>#${inc.id}</td>
        <td>
          <button type="button" class="incident-title-btn" data-action="view" data-id="${inc.id}">
            ${escapeHtml(inc.title)}
          </button>
          <div class="incident-snippet">${escapeHtml(inc.description)}</div>
        </td>
        <td>${severityBadgeHtml(inc.severity)}</td>
        <td>${statusBadgeHtml(inc.status)}</td>
        <td>${escapeHtml(formatTimestamp(inc.updated_at))}</td>
        <td>
          <div class="row-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-action="view" data-id="${inc.id}">View</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="edit" data-id="${inc.id}">Edit</button>
            <button type="button" class="btn btn-ghost btn-sm" data-action="delete" data-id="${inc.id}">Delete</button>
          </div>
        </td>
      </tr>
    `
    )
    .join("");
}

async function refreshDashboardData() {
  await Promise.all([loadSummary(), loadIncidents()]);
}

function syncSidebarActiveState() {
  document.querySelectorAll(".nav-item[data-status-filter]").forEach((btn) => {
    const filterVal = btn.dataset.statusFilter;
    btn.classList.toggle("active", filterVal === state.filters.status);
  });
  document.getElementById("filter-status").value = state.filters.status;
}

/* ---------- Create / Edit Incident Modal ---------- */
function openFormModal(incident = null) {
  const modal = document.getElementById("incident-form-modal");
  const titleEl = document.getElementById("form-modal-title");
  const statusGroup = document.getElementById("form-status-group");
  const errorBox = document.getElementById("form-modal-error");
  errorBox.className = "alert hidden";
  errorBox.textContent = "";

  if (incident) {
    state.editingId = incident.id;
    titleEl.textContent = `Edit Incident #${incident.id}`;
    document.getElementById("incident-title").value = incident.title;
    document.getElementById("incident-description").value = incident.description;
    document.getElementById("incident-severity").value = incident.severity;
    document.getElementById("incident-status").value = incident.status;
    statusGroup.classList.remove("hidden");
  } else {
    state.editingId = null;
    titleEl.textContent = "Report New Incident";
    document.getElementById("incident-form").reset();
    document.getElementById("incident-severity").value = "MEDIUM";
    statusGroup.classList.add("hidden");
  }

  modal.classList.remove("hidden");
}

function closeFormModal() {
  document.getElementById("incident-form-modal").classList.add("hidden");
  state.editingId = null;
}

async function handleFormSubmit(event) {
  event.preventDefault();
  const errorBox = document.getElementById("form-modal-error");
  const saveBtn = document.getElementById("form-save-btn");

  const title = document.getElementById("incident-title").value.trim();
  const description = document.getElementById("incident-description").value.trim();
  const severity = document.getElementById("incident-severity").value;
  const status = document.getElementById("incident-status").value;

  saveBtn.disabled = true;
  saveBtn.textContent = "Saving...";

  try {
    if (state.editingId !== null) {
      await apiRequest(`/api/v1/incidents/${state.editingId}`, {
        method: "PUT",
        body: { title, description, severity, status },
      });
      showPageAlert("Incident updated successfully.", "success");
    } else {
      await apiRequest("/api/v1/incidents", {
        method: "POST",
        body: { title, description, severity },
      });
      showPageAlert("Incident reported successfully.", "success");
    }

    closeFormModal();
    await refreshDashboardData();
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.className = "alert alert-error";
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = "Save Incident";
  }
}

/* ---------- Incident Detail Modal ---------- */
async function openDetailModal(incidentId) {
  const modal = document.getElementById("incident-detail-modal");
  const errorBox = document.getElementById("detail-modal-error");
  errorBox.className = "alert hidden";
  errorBox.textContent = "";

  try {
    const inc = await apiRequest(`/api/v1/incidents/${incidentId}`, { method: "GET" });
    state.selectedIncidentId = inc.id;

    document.getElementById("detail-modal-title").textContent = `#${inc.id} — ${inc.title}`;
    document.getElementById("detail-badges").innerHTML = `${severityBadgeHtml(inc.severity)} ${statusBadgeHtml(inc.status)}`;
    document.getElementById("detail-description").textContent = inc.description;
    document.getElementById("detail-created").textContent = formatTimestamp(inc.created_at);
    document.getElementById("detail-updated").textContent = formatTimestamp(inc.updated_at);
    document.getElementById("detail-status-select").value = inc.status;

    modal.classList.remove("hidden");
  } catch (error) {
    showPageAlert(error.message, "error");
  }
}

function closeDetailModal() {
  document.getElementById("incident-detail-modal").classList.add("hidden");
  state.selectedIncidentId = null;
}

async function handleStatusTransition() {
  if (!state.selectedIncidentId) return;
  const newStatus = document.getElementById("detail-status-select").value;
  const errorBox = document.getElementById("detail-modal-error");
  const updateBtn = document.getElementById("detail-status-btn");

  updateBtn.disabled = true;
  try {
    const updated = await apiRequest(`/api/v1/incidents/${state.selectedIncidentId}/status`, {
      method: "PATCH",
      body: { status: newStatus },
    });
    document.getElementById("detail-badges").innerHTML = `${severityBadgeHtml(updated.severity)} ${statusBadgeHtml(updated.status)}`;
    document.getElementById("detail-updated").textContent = formatTimestamp(updated.updated_at);
    showPageAlert(`Incident #${updated.id} marked as ${STATUS_LABELS[updated.status]}.`, "success");
    await refreshDashboardData();
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.className = "alert alert-error";
  } finally {
    updateBtn.disabled = false;
  }
}

async function handleDeleteIncident(incidentId) {
  const confirmed = window.confirm(`Delete incident #${incidentId}? This action cannot be undone.`);
  if (!confirmed) return;

  try {
    await apiRequest(`/api/v1/incidents/${incidentId}`, { method: "DELETE" });
    if (state.selectedIncidentId === incidentId) {
      closeDetailModal();
    }
    showPageAlert(`Incident #${incidentId} deleted.`, "success");
    await refreshDashboardData();
  } catch (error) {
    showPageAlert(error.message, "error");
  }
}

function bindEvents() {
  // Sidebar mobile toggle
  const sidebar = document.getElementById("sidebar");
  document.getElementById("mobile-menu-btn").addEventListener("click", () => {
    sidebar.classList.toggle("open");
  });

  // Sidebar status filter links
  document.querySelectorAll(".nav-item[data-status-filter]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      state.filters.status = btn.dataset.statusFilter;
      syncSidebarActiveState();
      sidebar.classList.remove("open");
      await loadIncidents();
    });
  });

  // New incident buttons
  document.getElementById("new-incident-btn").addEventListener("click", () => openFormModal());
  document.getElementById("empty-new-btn").addEventListener("click", () => openFormModal());

  // Logout
  document.getElementById("logout-btn").addEventListener("click", () => {
    clearSession();
    window.location.href = "/";
  });

  // Filter toolbar controls
  document.getElementById("filter-status").addEventListener("change", async (e) => {
    state.filters.status = e.target.value;
    syncSidebarActiveState();
    await loadIncidents();
  });

  document.getElementById("filter-severity").addEventListener("change", async (e) => {
    state.filters.severity = e.target.value;
    await loadIncidents();
  });

  let searchTimer = null;
  document.getElementById("filter-search").addEventListener("input", (e) => {
    state.filters.search = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      loadIncidents();
    }, 250);
  });

  // Table action delegation
  document.getElementById("incidents-tbody").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const action = btn.dataset.action;

    if (action === "view") {
      openDetailModal(id);
    } else if (action === "edit") {
      const incident = state.incidents.find((item) => item.id === id);
      if (incident) openFormModal(incident);
    } else if (action === "delete") {
      handleDeleteIncident(id);
    }
  });

  // Form modal events
  document.getElementById("incident-form").addEventListener("submit", handleFormSubmit);
  document.getElementById("form-modal-close").addEventListener("click", closeFormModal);
  document.getElementById("form-cancel-btn").addEventListener("click", closeFormModal);

  // Detail modal events
  document.getElementById("detail-modal-close").addEventListener("click", closeDetailModal);
  document.getElementById("detail-status-btn").addEventListener("click", handleStatusTransition);
  document.getElementById("detail-edit-btn").addEventListener("click", () => {
    const id = state.selectedIncidentId;
    const incident = state.incidents.find((item) => item.id === id);
    closeDetailModal();
    if (incident) openFormModal(incident);
  });
  document.getElementById("detail-delete-btn").addEventListener("click", () => {
    if (state.selectedIncidentId) {
      handleDeleteIncident(state.selectedIncidentId);
    }
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  if (!getToken()) {
    window.location.href = "/";
    return;
  }

  bindEvents();
  clearPageAlert();

  try {
    await loadCurrentUser();
    await refreshDashboardData();
  } catch (error) {
    showPageAlert(error.message, "error");
  }
});
