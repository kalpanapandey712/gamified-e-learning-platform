document.addEventListener('DOMContentLoaded', () => {
    enforceAdminAccess();
    setupNavigation();
    setupForms();
    initializeAdminDashboard();
});

// Prevent cached admin dashboard access after logout via back button
window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
        enforceAdminAccess();
    }
});

function enforceAdminAccess() {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    if (!token || user.role !== 'admin') {
        window.location.href = 'role-select.html';
        return;
    }
    const adminName = document.getElementById('adminName');
    if (adminName) adminName.textContent = user.fullName || 'Admin';
}

function setupNavigation() {
    const navButtons = document.querySelectorAll('.admin-nav-btn[data-section]');
    const sections = document.querySelectorAll('.admin-section');

    navButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            navButtons.forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            const target = btn.dataset.section;
            sections.forEach((section) => {
                section.classList.toggle('active', section.id === target);
            });
        });
    });

    const logoutBtn = document.getElementById('adminLogoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            if (typeof window.performLogout === 'function') {
                window.performLogout();
                return;
            }
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            localStorage.removeItem('rememberMe');
            localStorage.removeItem('signupRole');
            window.location.href = 'role-select.html';
        });
    }
}

function setupForms() {
    const uploadForm = document.getElementById('uploadMaterialForm');
    if (uploadForm) uploadForm.addEventListener('submit', handleMaterialUpload);

    const rewardForm = document.getElementById('rewardForm');
    if (rewardForm) rewardForm.addEventListener('submit', handleRewardSubmit);

    const refreshBtn = document.getElementById('refreshStreakProfilesBtn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', async () => {
            try {
                refreshBtn.disabled = true;
                refreshBtn.textContent = 'Refreshing...';
                await API.admin.rebuildStreakProfiles(1000);
                showToast('Streak profiles refreshed successfully', 'success');
                await loadStreakRiskUsers();
            } catch (error) {
                showToast(error.message || 'Failed to refresh streak profiles', 'error');
            } finally {
                refreshBtn.disabled = false;
                refreshBtn.textContent = 'Refresh Profiles';
            }
        });
    }

    const loadBtn = document.getElementById('loadStreakRiskBtn');
    if (loadBtn) {
        loadBtn.addEventListener('click', () => {
            loadStreakRiskUsers();
        });
    }
}

async function initializeAdminDashboard() {
    await Promise.all([
        loadOverview(),
        loadAnalytics(),
        loadMaterials(),
        loadStudents(),
        loadLeaderboard(),
        loadStreakRiskUsers()
    ]);
}

async function loadOverview() {
    try {
        const data = await API.admin.getOverview();
        document.getElementById('totalStudents').textContent = data.totalStudents || 0;
        document.getElementById('totalMaterials').textContent = data.totalMaterials || 0;
        document.getElementById('avgScores').textContent = data.averageScores || 0;
    } catch (error) {
        console.error(error);
    }
}

async function loadAnalytics() {
    try {
        const data = await API.admin.getAnalytics();
        renderMaterialsBySubject(data.materialsBySubject || []);
        renderBarChart('studentsByGradeChart', (data.studentsByGrade || []).map((x) => ({
            label: `Class ${x.grade}`,
            value: x.count
        })), { valueSuffix: '' });
        renderBarChart('avgPointsByGradeChart', (data.avgPointsByGrade || []).map((x) => ({
            label: `Class ${x.grade}`,
            value: x.avgPoints
        })), { valueSuffix: '' });
    } catch (error) {
        console.error(error);
    }
}

function renderMaterialsBySubject(items) {
    const canvasId = 'materialsBySubjectChart';
    const legend = document.getElementById('materialsBySubjectLegend');
    const normalized = items
        .map((x) => ({ label: subjectLabel(x.subject), value: x.count }))
        .sort((a, b) => b.value - a.value);

    renderDonutChart(canvasId, normalized);

    if (legend) {
        if (!normalized.length) {
            legend.innerHTML = '<span class="muted">No materials yet.</span>';
            return;
        }
        const colors = getPalette(normalized.length);
        legend.innerHTML = normalized
            .map((x, i) => `
                <span class="legend-item">
                    <span class="legend-swatch" style="background:${colors[i]}"></span>
                    ${x.label} (${x.value})
                </span>
            `)
            .join('');
    }
}

function subjectLabel(subject) {
    const map = {
        math: 'Mathematics',
        english: 'English',
        hindi: 'Hindi',
        gk: 'General Knowledge',
        science: 'Science'
    };
    return map[subject] || String(subject || 'Unknown');
}

function getPalette(n) {
    const base = [
        '#d98a7b',
        '#f0c8aa',
        '#f3c9b8',
        '#bc6e61',
        '#faefe8',
        '#caa8a1'
    ];
    const out = [];
    for (let i = 0; i < n; i++) out.push(base[i % base.length]);
    return out;
}

function renderBarChart(canvasId, series, opts = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || canvas.width || 360;
    const height = canvas.height || 140;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    const padding = 16;
    const chartW = width - padding * 2;
    const chartH = height - padding * 2 - 18;
    const max = Math.max(1, ...series.map((s) => Number(s.value) || 0));

    // axes baseline
    ctx.fillStyle = 'rgba(47, 42, 40, 0.08)';
    ctx.fillRect(padding, padding + chartH, chartW, 2);

    const gap = 10;
    const barW = series.length ? (chartW - gap * (series.length - 1)) / series.length : chartW;
    const colors = getPalette(series.length);

    ctx.font = '12px Poppins, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(47, 42, 40, 0.7)';

    series.forEach((s, i) => {
        const v = Number(s.value) || 0;
        const h = Math.round((v / max) * (chartH - 6));
        const x = padding + i * (barW + gap);
        const y = padding + (chartH - h);

        // bar
        ctx.fillStyle = colors[i];
        roundRect(ctx, x, y, barW, h, 10);
        ctx.fill();

        // value label
        ctx.fillStyle = 'rgba(47, 42, 40, 0.8)';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`${v}${opts.valueSuffix || ''}`, x + barW / 2, y - 4);

        // x label (trim)
        const label = String(s.label || '').replace('Class ', '');
        ctx.fillStyle = 'rgba(47, 42, 40, 0.65)';
        ctx.textBaseline = 'top';
        ctx.fillText(label, x + barW / 2, padding + chartH + 6);
    });
}

function renderDonutChart(canvasId, series) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || canvas.width || 360;
    const height = canvas.height || 140;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    const total = series.reduce((sum, s) => sum + (Number(s.value) || 0), 0);
    const cx = width / 2;
    const cy = height / 2;
    const r = Math.min(width, height) * 0.34;
    const innerR = r * 0.62;

    // empty state ring
    if (!total) {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(47, 42, 40, 0.12)';
        ctx.lineWidth = r - innerR;
        ctx.arc(cx, cy, (r + innerR) / 2, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(47, 42, 40, 0.65)';
        ctx.font = '13px Poppins, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('No data', cx, cy);
        return;
    }

    const colors = getPalette(series.length);
    let start = -Math.PI / 2;

    series.forEach((s, i) => {
        const v = Number(s.value) || 0;
        if (v <= 0) return;
        const angle = (v / total) * Math.PI * 2;

        ctx.beginPath();
        ctx.strokeStyle = colors[i];
        ctx.lineWidth = r - innerR;
        ctx.lineCap = 'butt';
        ctx.arc(cx, cy, (r + innerR) / 2, start, start + angle);
        ctx.stroke();

        start += angle;
    });

    // center label
    ctx.fillStyle = 'rgba(47, 42, 40, 0.8)';
    ctx.font = '14px Poppins, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${total} total`, cx, cy);
}

function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
}

async function loadMaterials() {
    try {
        const materials = await API.admin.getMaterials();
        const container = document.getElementById('materialsGrid');
        if (!container) return;
        if (!materials.length) {
            container.innerHTML = '<p>No materials uploaded yet.</p>';
            return;
        }

        const apiOrigin = typeof window.getApiServerOrigin === 'function'
            ? window.getApiServerOrigin()
            : 'http://localhost:5000';

        container.innerHTML = materials.map((material) => `
            <div class="material-card">
                <h4>${material.title}</h4>
                <p>${material.subject.toUpperCase()} | Class ${material.grade}</p>
                <p>${material.description || ''}</p>
                <a href="${apiOrigin}${material.fileUrl}" target="_blank" rel="noopener noreferrer">View PDF</a>
            </div>
        `).join('');
    } catch (error) {
        console.error(error);
    }
}

async function loadStudents() {
    try {
        const students = await API.admin.getStudents();
        const table = document.getElementById('studentsTable');
        const rewardStudent = document.getElementById('rewardStudent');
        if (!table || !rewardStudent) return;

        rewardStudent.innerHTML = '<option value="">Select Student</option>' + students
            .map((student) => `<option value="${student.id}">${student.name} (Class ${student.grade})</option>`)
            .join('');

        table.innerHTML = students.map((student) => `
            <div class="student-card">
                <div class="student-head">
                    <strong>${student.name}</strong>
                    <span>${student.phone}</span>
                </div>
                <p>Completed Lessons: ${student.completedLessons}%</p>
                <div class="progress-wrap"><div class="progress-value" style="width:${student.completedLessons}%"></div></div>
                <p>Score: ${student.scores} | Games: ${student.gamesPlayed}</p>
            </div>
        `).join('');
    } catch (error) {
        console.error(error);
    }
}

async function loadLeaderboard() {
    try {
        const board = await API.admin.getLeaderboard();
        const list = document.getElementById('leaderboardList');
        if (!list) return;
        list.innerHTML = board.map((entry) => `
            <div class="leaderboard-item">
                <strong>#${entry.rank} ${entry.name}</strong>
                <p>Class ${entry.grade} • ${entry.points} pts</p>
            </div>
        `).join('');
    } catch (error) {
        console.error(error);
    }
}

async function loadStreakRiskUsers() {
    try {
        const minRiskInput = document.getElementById('streakMinRisk');
        const list = document.getElementById('streakRiskList');
        const meta = document.getElementById('streakRiskMeta');
        if (!list || !meta) return;

        const minRisk = Number(minRiskInput?.value || 0.5);
        const result = await API.admin.getStreakRiskUsers({ limit: 20, minRisk });
        const users = result.users || [];

        meta.textContent = `Date: ${result.dateKey || '-'} | Users above risk ${minRisk}: ${users.length}`;

        if (!users.length) {
            list.innerHTML = '<p class="muted">No at-risk users for selected threshold.</p>';
            return;
        }

        list.innerHTML = users.map((u) => `
            <div class="streak-risk-item">
                <div class="risk-head">
                    <strong>${u.name}</strong>
                    <span class="risk-score">${(u.riskScore * 100).toFixed(1)}% risk</span>
                </div>
                <p>${u.email} | Class ${u.grade} | Streak ${u.currentStreakDays} day(s)</p>
                <p>Best Time: <strong>${u.bestTimeSlot}</strong> | Action: <strong>${u.recommendedAction}</strong></p>
                <p class="muted">Reason: ${u.reason} | Fatigue: ${(u.fatigueScore * 100).toFixed(0)}%</p>
            </div>
        `).join('');
    } catch (error) {
        console.error(error);
    }
}

async function handleMaterialUpload(event) {
    event.preventDefault();
    const title = document.getElementById('materialTitle').value.trim();
    const subject = document.getElementById('materialSubject').value;
    const grade = document.getElementById('materialClass').value;
    const description = document.getElementById('materialDescription').value.trim();
    const fileInput = document.getElementById('materialFile');
    const file = fileInput?.files?.[0];

    if (!file) {
        showToast('Please choose a PDF file', 'error');
        return;
    }

    const formData = new FormData();
    formData.append('title', title);
    formData.append('subject', subject);
    formData.append('grade', grade);
    formData.append('description', description);
    formData.append('file', file);

    try {
        await API.admin.uploadMaterial(formData);
        showToast('Material uploaded successfully', 'success');
        event.target.reset();
        await Promise.all([loadMaterials(), loadOverview()]);
    } catch (error) {
        showToast(error.message || 'Upload failed', 'error');
    }
}

async function handleRewardSubmit(event) {
    event.preventDefault();
    const studentId = document.getElementById('rewardStudent').value;
    const badgeName = document.getElementById('rewardBadge').value.trim();
    const points = Number(document.getElementById('rewardPoints').value || 0);
    const stars = Number(document.getElementById('rewardStars').value || 0);

    try {
        await API.admin.assignReward({ studentId, badgeName, points, stars });
        showToast('Reward assigned successfully', 'success');
        event.target.reset();
        await Promise.all([loadStudents(), loadLeaderboard(), loadOverview()]);
    } catch (error) {
        showToast(error.message || 'Failed to assign reward', 'error');
    }
}
