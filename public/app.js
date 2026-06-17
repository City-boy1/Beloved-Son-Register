/* ═══════════════════════════════════════════════════════
   BELOVED SON CATHEDRAL — SUNDAY SCHOOL REGISTER
   Vanilla JS App Logic
   ═══════════════════════════════════════════════════════ */

const API = '';

// ── State ──────────────────────────────────────────────
let members = [];
let attendanceMap = {};
let pendingDeleteId = null;

// ── DOM references ─────────────────────────────────────
const tbody        = document.getElementById('members-tbody');
const statTotal    = document.getElementById('stat-total');
const statMales    = document.getElementById('stat-males');
const statFemales  = document.getElementById('stat-females');
const barMale      = document.getElementById('bar-male');
const barFemale    = document.getElementById('bar-female');
const labelMale    = document.getElementById('label-male');
const labelFemale  = document.getElementById('label-female');
const countBadge   = document.getElementById('member-count-badge');
const dateInput    = document.getElementById('attendance-date');
const modalOverlay = document.getElementById('modal-overlay');
const confirmBtn   = document.getElementById('confirm-delete-btn');
const modalBody    = document.getElementById('modal-body');
const toast        = document.getElementById('toast');

// ── Init ──────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('footer-year').textContent = new Date().getFullYear();
  dateInput.value = todayISO();
  document.getElementById('daily-date').value = todayISO();

  const mm = document.getElementById('monthly-month');
  mm.value = todayISO().slice(0, 7);

  const yearSel = document.getElementById('yearly-year');
  const thisYear = new Date().getFullYear();
  for (let y = thisYear; y >= thisYear - 5; y--) {
    const opt = document.createElement('option');
    opt.value = y;
    opt.textContent = y;
    yearSel.appendChild(opt);
  }

  loadAll();

  dateInput.addEventListener('change', () => loadAttendance(dateInput.value));
  document.getElementById('save-attendance-btn').addEventListener('click', saveAllAttendance);

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    });
  });
});

function todayISO() {
  return new Date().toISOString().split('T')[0];
}

async function loadAll() {
  await loadMembers();
  await loadAttendance(dateInput.value);
  renderTable();
  updateStats();
}

async function loadMembers() {
  try {
    const res = await fetch(`${API}/api/members`);
    if (!res.ok) throw new Error('Server error');
    members = await res.json();
  } catch (e) {
    showToast('Could not load members. Is the server running?', 'error');
  }
}

async function loadAttendance(date) {
  try {
    const res = await fetch(`${API}/api/attendance/${date}`);
    if (!res.ok) throw new Error();
    const records = await res.json();
    attendanceMap = {};
    records.forEach(r => { attendanceMap[r.member_id] = r.present; });
    members.forEach(m => {
      const cb = document.getElementById(`cb-${m.id}`);
      if (cb) {
        cb.checked = !!attendanceMap[m.id];
        updateAttendLabel(m.id, cb.checked);
      }
    });
  } catch (e) {
    attendanceMap = {};
  }
}

function renderTable() {
  tbody.innerHTML = '';
  if (members.length === 0) {
    tbody.innerHTML = `
      <tr id="empty-row">
        <td colspan="8" class="empty-state">
          <div class="empty-icon">👦👧</div>
          <p>No children registered yet.</p>
          <p>Click <strong>"+ Add New Child"</strong> to get started.</p>
        </td>
      </tr>`;
    return;
  }
  members.forEach((m, i) => {
    const isPresent   = !!attendanceMap[m.id];
    const genderClass = m.gender === 'Male' ? 'male' : 'female';
    const genderIcon  = m.gender === 'Male' ? '👦' : '👧';
    const tr = document.createElement('tr');
    tr.id = `row-${m.id}`;
    tr.innerHTML = `
      <td class="row-num">${i + 1}</td>
      <td><span class="child-name child-name-link" onclick="showHistory(${m.id}, '${escapeHtml(m.name)}')">${escapeHtml(m.name)}</span></td>
      <td>${m.age} yrs</td>
      <td><span class="gender-badge ${genderClass}">${genderIcon} ${escapeHtml(m.gender)}</span></td>
      <td>${escapeHtml(m.guardian)}</td>
      <td><a href="tel:${escapeHtml(m.phone)}" style="color:inherit;text-decoration:none;">${escapeHtml(m.phone)}</a></td>
      <td>
        <div class="attend-check">
          <input type="checkbox" id="cb-${m.id}" ${isPresent ? 'checked' : ''}
            onchange="toggleAttendance(${m.id}, this.checked)" />
          <span class="attend-label ${isPresent ? 'present' : ''}" id="lbl-${m.id}">
            ${isPresent ? '✓ Present' : 'Absent'}
          </span>
        </div>
      </td>
      <td>
      <div style="display:flex;gap:0.4rem">
        <button class="btn-edit" onclick="openEditModal(${m.id})">Edit</button>
          <button class="btn-delete" onclick="confirmDelete(${m.id}, '${escapeHtml(m.name)}')">Remove</button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function updateStats() {
  const total   = members.length;
  const males   = members.filter(m => m.gender === 'Male').length;
  const females = members.filter(m => m.gender === 'Female').length;
  statTotal.textContent   = total;
  statMales.textContent   = males;
  statFemales.textContent = females;
  countBadge.textContent  = total;
  const malePct   = total === 0 ? 50 : Math.round((males / total) * 100);
  const femalePct = 100 - malePct;
  barMale.style.width   = `${malePct}%`;
  barFemale.style.width = `${femalePct}%`;
  labelMale.textContent   = total === 0 ? '–' : `${malePct}% Boys`;
  labelFemale.textContent = total === 0 ? '–' : `${femalePct}% Girls`;
}

function toggleForm() {
  const wrap    = document.getElementById('add-form-wrap');
  const btn     = document.getElementById('toggle-form-btn');
  const visible = wrap.style.display !== 'none';
  wrap.style.display = visible ? 'none' : 'block';
  btn.textContent    = visible ? '+ Add New Child' : '✕ Close Form';
}

async function addMember(e) {
  e.preventDefault();
  const payload = {
    name:     document.getElementById('f-name').value.trim(),
    age:      parseInt(document.getElementById('f-age').value),
    gender:   document.getElementById('f-gender').value,
    guardian: document.getElementById('f-guardian').value.trim(),
    phone:    document.getElementById('f-phone').value.trim(),
  };
  try {
    const res = await fetch(`${API}/api/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) { const err = await res.json(); throw new Error(err.error); }
    const newMember = await res.json();
    members.push(newMember);
    renderTable();
    updateStats();
    document.getElementById('add-form').reset();
    toggleForm();
    showToast(`✅ ${payload.name} added to the register!`, 'success');
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error');
  }
}

function confirmDelete(id, name) {
  pendingDeleteId = id;
  modalBody.textContent = `This will permanently remove "${name}" from the register.`;
  modalOverlay.classList.add('active');
  confirmBtn.onclick = () => deleteMember(id, name);
}

function closeModal() {
  modalOverlay.classList.remove('active');
  pendingDeleteId = null;
}

// ── Edit Member ───────────────────────────────────────
function openEditModal(id) {
  const m = members.find(m => m.id === id);
  if (!m) return;
  document.getElementById('edit-id').value       = m.id;
  document.getElementById('edit-name').value     = m.name;
  document.getElementById('edit-age').value      = m.age;
  document.getElementById('edit-gender').value   = m.gender;
  document.getElementById('edit-guardian').value = m.guardian || '';
  document.getElementById('edit-phone').value    = m.phone || '';
  document.getElementById('edit-modal-overlay').classList.add('active');
}

function closeEditModal() {
  document.getElementById('edit-modal-overlay').classList.remove('active');
}

async function submitEdit(e) {
  e.preventDefault();
  const id      = document.getElementById('edit-id').value;
  const payload = {
    name:     document.getElementById('edit-name').value.trim(),
    age:      parseInt(document.getElementById('edit-age').value),
    gender:   document.getElementById('edit-gender').value,
    guardian: document.getElementById('edit-guardian').value.trim(),
    phone:    document.getElementById('edit-phone').value.trim(),
  };
  try {
    const res = await fetch(`${API}/api/members/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) { const err = await res.json(); throw new Error(err.error); }
    const updated = await res.json();
    members = members.map(m => m.id === updated.id ? updated : m);
    renderTable();
    closeEditModal();
    showToast(`✅ ${updated.name} updated successfully.`, 'success');
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error');
  }
}

async function deleteMember(id, name) {
  closeModal();
  try {
    const res = await fetch(`${API}/api/members/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Delete failed');
    members = members.filter(m => m.id !== id);
    const row = document.getElementById(`row-${id}`);
    if (row) {
      row.style.transition = 'opacity 0.3s, transform 0.3s';
      row.style.opacity    = '0';
      row.style.transform  = 'translateX(20px)';
      setTimeout(() => { renderTable(); updateStats(); }, 300);
    } else {
      renderTable(); updateStats();
    }
    showToast(`🗑️ ${name} removed from the register.`, 'success');
  } catch (e) {
    showToast('Failed to delete. Please try again.', 'error');
  }
}

function toggleAttendance(memberId, present) {
  attendanceMap[memberId] = present;
  updateAttendLabel(memberId, present);
}

function updateAttendLabel(memberId, present) {
  const lbl = document.getElementById(`lbl-${memberId}`);
  if (!lbl) return;
  lbl.textContent = present ? '✓ Present' : 'Absent';
  lbl.className   = `attend-label ${present ? 'present' : ''}`;
}

async function saveAllAttendance() {
  const date = dateInput.value;
  if (!date)               { showToast('Please select a date first.', 'error'); return; }
  if (members.length === 0){ showToast('No members to save attendance for.', 'error'); return; }
  const saves = members.map(m =>
    fetch(`${API}/api/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ member_id: m.id, date, present: !!attendanceMap[m.id] }),
    })
  );
  try {
    await Promise.all(saves);
    const presentCount = members.filter(m => attendanceMap[m.id]).length;
    showToast(`✅ Attendance saved! ${presentCount}/${members.length} present on ${formatDate(date)}`, 'success');
  } catch (e) {
    showToast('Failed to save attendance. Please try again.', 'error');
  }
}

// ── Child History Modal ───────────────────────────────
async function showHistory(memberId, name) {
  document.getElementById('history-modal-title').textContent = `📋 ${name} — Last 10 Sessions`;
  document.getElementById('history-modal-body').innerHTML = '<p class="placeholder-text">Loading…</p>';
  document.getElementById('history-modal-overlay').classList.add('active');
  try {
    const res     = await fetch(`${API}/api/attendance/member/${memberId}`);
    const records = await res.json();
    if (records.length === 0) {
      document.getElementById('history-modal-body').innerHTML =
        '<p class="placeholder-text">No attendance records yet for this child.</p>';
      return;
    }
    const totalSessions = records.length;
    const presentCount  = records.filter(r => r.present).length;
    const rate          = Math.round((presentCount / totalSessions) * 100);
    let html = `
      <div class="history-summary">
        <span class="history-rate" style="color:${rate >= 75 ? '#1B4332' : rate >= 50 ? '#D4AF37' : '#c0392b'}">${rate}%</span>
        <span class="history-rate-label">Attendance Rate (last ${totalSessions} sessions)</span>
      </div>
      <table class="analytics-table">
        <thead><tr><th>Date</th><th>Status</th></tr></thead>
        <tbody>
    `;
    records.forEach(r => {
      const dateStr = r.date.split ? r.date.split('T')[0] : String(r.date).slice(0, 10);
      const status  = r.present
        ? '<span class="badge-present">✓ Present</span>'
        : '<span class="badge-absent">✗ Absent</span>';
      html += `<tr><td>${formatDate(dateStr)}</td><td>${status}</td></tr>`;
    });
    html += '</tbody></table>';
    document.getElementById('history-modal-body').innerHTML = html;
  } catch (e) {
    document.getElementById('history-modal-body').innerHTML =
      '<p class="placeholder-text" style="color:red">Failed to load history.</p>';
  }
}

function closeHistoryModal() {
  document.getElementById('history-modal-overlay').classList.remove('active');
}

// ── Daily Summary ─────────────────────────────────────
async function loadDailySummary() {
  const date    = document.getElementById('daily-date').value;
  const content = document.getElementById('daily-summary-content');
  if (!date) { showToast('Select a date first.', 'error'); return; }
  content.innerHTML = '<p class="placeholder-text">Loading…</p>';
  try {
    const res     = await fetch(`${API}/api/attendance/${date}`);
    const records = await res.json();
    const presentIds = new Set(records.filter(r => r.present).map(r => r.member_id));
    const presentMembers = members.filter(m => presentIds.has(m.id));
    const absentMembers  = members.filter(m => !presentIds.has(m.id));
    const total   = members.length;
    const present = presentMembers.length;
    const absent  = total - present;
    const rate    = total === 0 ? 0 : Math.round((present / total) * 100);
    let html = `
      <div class="daily-header">
        <h3>${formatDate(date)}</h3>
        <div class="daily-stats">
          <div class="daily-stat green"><span>${present}</span><small>Present</small></div>
          <div class="daily-stat red"><span>${absent}</span><small>Absent</small></div>
          <div class="daily-stat gold"><span>${rate}%</span><small>Rate</small></div>
        </div>
      </div>
      <div class="daily-rate-bar">
        <div class="daily-rate-fill" style="width:${rate}%"></div>
      </div>
    `;
    if (presentMembers.length > 0) {
      html += `<h4 class="list-heading present-heading">✓ Present (${presentMembers.length})</h4><ul class="attendance-list">`;
      presentMembers.forEach(m => {
        html += `<li class="attendance-item present-item"><span>${escapeHtml(m.name)}</span><span class="item-meta">${m.age} yrs · ${m.gender}</span></li>`;
      });
      html += '</ul>';
    }
    if (absentMembers.length > 0) {
      html += `<h4 class="list-heading absent-heading">✗ Absent (${absentMembers.length})</h4><ul class="attendance-list">`;
      absentMembers.forEach(m => {
        html += `<li class="attendance-item absent-item"><span>${escapeHtml(m.name)}</span><span class="item-meta">${m.age} yrs · ${m.gender}</span></li>`;
      });
      html += '</ul>';
    }
    if (total === 0) html = '<p class="placeholder-text">No children registered yet.</p>';
    content.innerHTML = html;
  } catch (e) {
    content.innerHTML = '<p class="placeholder-text" style="color:red">Failed to load summary.</p>';
  }
}

// ── Monthly Overview ──────────────────────────────────
async function loadMonthly() {
  const val     = document.getElementById('monthly-month').value;
  const content = document.getElementById('monthly-content');
  if (!val) { showToast('Select a month first.', 'error'); return; }
  const [year, month] = val.split('-');
  content.innerHTML = '<p class="placeholder-text">Loading…</p>';
  try {
    const res     = await fetch(`${API}/api/attendance/aggregate/${year}/${month}`);
    const records = await res.json();
    if (records.length === 0) {
      content.innerHTML = '<p class="placeholder-text">No attendance records for this month.</p>';
      return;
    }
    const monthName = new Date(`${val}-01`).toLocaleDateString('en-GH', { month: 'long', year: 'numeric' });
    let html = `
      <h3 class="analytics-month-title">${monthName}</h3>
      <table class="analytics-table">
        <thead><tr><th>Date</th><th>Present</th><th>Total</th><th>Rate</th><th>Visual</th></tr></thead>
        <tbody>
    `;
    records.forEach(r => {
      const rate    = r.total_count > 0 ? Math.round((r.present_count / r.total_count) * 100) : 0;
      const color   = rate >= 75 ? '#1B4332' : rate >= 50 ? '#D4AF37' : '#c0392b';
      const dateStr = r.date.split ? r.date.split('T')[0] : String(r.date).slice(0, 10);
      html += `
        <tr>
          <td>${formatDate(dateStr)}</td>
          <td>${r.present_count}</td>
          <td>${r.total_count}</td>
          <td style="color:${color};font-weight:600">${rate}%</td>
          <td><div class="mini-bar-wrap"><div class="mini-bar-fill" style="width:${rate}%;background:${color}"></div></div></td>
        </tr>
      `;
    });
    html += '</tbody></table>';

// Top attenders for month
try {
  const mRes = await fetch(`${API}/api/members`);
  const allMembers = await mRes.json();
  const aRes = await fetch(`${API}/api/attendance/aggregate/members/${year}/${month}`);
  const topData = await aRes.json();
  if (topData.length > 0) {
    const maxCount = topData[0].present_count;
    html += `<div class="top-attenders"><h4 class="top-attenders-title">🏅 Top Attenders — ${monthName}</h4>`;
    topData.forEach((r, i) => {
      const member = allMembers.find(m => m.id === r.member_id);
      const name = member ? member.name : `Child #${r.member_id}`;
      const pct  = maxCount > 0 ? Math.round((r.present_count / maxCount) * 100) : 0;
      const rankClass = i === 0 ? 'top1' : i === 1 ? 'top2' : i === 2 ? 'top3' : '';
      html += `
        <div class="attender-row">
          <span class="attender-rank ${rankClass}">${i + 1}</span>
          <span class="attender-name">${escapeHtml(name)}</span>
          <span class="attender-meta">${r.present_count} sessions</span>
          <div class="attender-bar-wrap"><div class="attender-bar-fill" style="width:${pct}%"></div></div>
        </div>`;
    });
    html += '</div>';
      }
    } catch(_) {}

    content.innerHTML = html;
  } catch (e) {
    content.innerHTML = '<p class="placeholder-text" style="color:red">Failed to load monthly data.</p>';
  }
}

// ── Yearly Report ─────────────────────────────────────
async function loadYearly() {
  const year    = document.getElementById('yearly-year').value;
  const content = document.getElementById('yearly-content');
  content.innerHTML = '<p class="placeholder-text">Loading…</p>';
  try {
    const res     = await fetch(`${API}/api/attendance/aggregate/${year}`);
    const records = await res.json();
    if (records.length === 0) {
      content.innerHTML = '<p class="placeholder-text">No attendance records for this year.</p>';
      return;
    }
    const totalSessions = records.reduce((s, r) => s + Number(r.session_count), 0);
    const totalPresent  = records.reduce((s, r) => s + Number(r.present_count), 0);
    const totalEntries  = records.reduce((s, r) => s + Number(r.total_count), 0);
    const overallRate   = totalEntries > 0 ? Math.round((totalPresent / totalEntries) * 100) : 0;
    let html = `
      <div class="yearly-summary">
        <div class="yearly-stat"><span>${year}</span><small>Year</small></div>
        <div class="yearly-stat"><span>${totalSessions}</span><small>Sessions</small></div>
        <div class="yearly-stat"><span>${overallRate}%</span><small>Avg Rate</small></div>
      </div>
      <table class="analytics-table">
        <thead><tr><th>Month</th><th>Sessions</th><th>Avg Present</th><th>Rate</th><th>Visual</th></tr></thead>
        <tbody>
    `;
    records.forEach(r => {
      const rate  = r.total_count > 0 ? Math.round((r.present_count / r.total_count) * 100) : 0;
      const color = rate >= 75 ? '#1B4332' : rate >= 50 ? '#D4AF37' : '#c0392b';
      html += `
        <tr>
          <td style="font-weight:600">${r.month_name}</td>
          <td>${r.session_count}</td>
          <td>${r.total_count > 0 ? Math.round(r.present_count / r.session_count) : '–'}</td>
          <td style="color:${color};font-weight:600">${rate}%</td>
          <td><div class="mini-bar-wrap"><div class="mini-bar-fill" style="width:${rate}%;background:${color}"></div></div></td>
        </tr>
      `;
    });
    html += '</tbody></table>';

try {
  const mRes = await fetch(`${API}/api/members`);
  const allMembers = await mRes.json();
  const aRes = await fetch(`${API}/api/attendance/aggregate/members/${year}`);
  const topData = await aRes.json();
  if (topData.length > 0) {
    const maxCount = topData[0].present_count;
    html += `<div class="top-attenders"><h4 class="top-attenders-title">🏅 Top Attenders — ${year}</h4>`;
    topData.forEach((r, i) => {
      const member = allMembers.find(m => m.id === r.member_id);
      const name = member ? member.name : `Child #${r.member_id}`;
      const pct  = maxCount > 0 ? Math.round((r.present_count / maxCount) * 100) : 0;
      const rankClass = i === 0 ? 'top1' : i === 1 ? 'top2' : i === 2 ? 'top3' : '';
      html += `
        <div class="attender-row">
          <span class="attender-rank ${rankClass}">${i + 1}</span>
          <span class="attender-name">${escapeHtml(name)}</span>
          <span class="attender-meta">${r.present_count} sessions</span>
          <div class="attender-bar-wrap"><div class="attender-bar-fill" style="width:${pct}%"></div></div>
        </div>`;
    });
    html += '</div>';
  }
  } catch(_) {}

    content.innerHTML = html;
  } catch (e) {
    content.innerHTML = '<p class="placeholder-text" style="color:red">Failed to load yearly data.</p>';
  }
}

// ── Toast ─────────────────────────────────────────────
let toastTimer;
function showToast(msg, type = 'info') {
  clearTimeout(toastTimer);
  toast.textContent = msg;
  toast.className = `toast ${type} show`;
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3500);
}

function escapeHtml(str) {
  const d = document.createElement('div');
  d.appendChild(document.createTextNode(String(str)));
  return d.innerHTML;
}

function formatDate(iso) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-GH', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}