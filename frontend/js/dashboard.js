// Advanced Dashboard JavaScript (dashboard page only)

document.addEventListener('DOMContentLoaded', () => {
    // Match /pages/dashboard.html (case-insensitive on Windows/hosting quirks)
    if (!/dashboard\.html/i.test(window.location.pathname)) {
        return;
    }

    setupNotesEvents();
    loadAdvancedDashboard();
});

function setupNotesEvents() {
    const saveNoteBtn = document.getElementById('saveNoteBtn');
    if (!saveNoteBtn) return;

    saveNoteBtn.addEventListener('click', async () => {
        const noteInput = document.getElementById('noteInput');
        const content = noteInput ? noteInput.value.trim() : '';

        if (!content) {
            if (typeof showToast === 'function') {
                showToast('Please write a note before saving.', 'error');
            }
            return;
        }

        try {
            await API.notes.saveNote(content);
            if (noteInput) noteInput.value = '';

            if (typeof showToast === 'function') {
                showToast('Note saved successfully!', 'success');
            }

            await loadNotes();
        } catch (error) {
            console.error('Error saving note:', error);
            if (typeof showToast === 'function') {
                showToast('Unable to save note right now.', 'error');
            }
        }
    });
}

async function loadAdvancedDashboard() {
    await Promise.all([
        loadDashboardData(),
        loadRecommendation(),
        loadNotes()
    ]);
}

async function loadDashboardData() {
    try {
        const data = await API.dashboard.getDashboard();
        renderSimpleProgressChart(data.progress || {});
        renderPreviousScores(data.recentScores || [], data.highestScore || 0);
        renderTotalLearningTime(data.totalLearningTimeSeconds || 0);
    } catch (error) {
        console.error('Error loading dashboard data:', error);
        const scoresList = document.getElementById('previousScoresList');
        if (scoresList) {
            scoresList.innerHTML = '<p class="no-activities">Could not load scores. Make sure you are logged in and the server is running.</p>';
        }
    }
}

function renderSimpleProgressChart(progress) {
    const chartEl = document.getElementById('progressChart');
    if (!chartEl) return;

    const math = Number(progress.math || 0);
    const english = Number(progress.english || 0);

    const bars = [
        { label: 'Math', value: math },
        { label: 'English', value: english }
    ];

    chartEl.innerHTML = bars.map((bar) => `
        <div class="chart-bar-item">
            <div class="chart-bar-track">
                <div class="chart-bar-fill" style="height: ${Math.max(0, Math.min(100, bar.value))}%"></div>
            </div>
            <div class="chart-label">${bar.label}</div>
            <div class="chart-value">${bar.value}%</div>
        </div>
    `).join('');
}

function renderPreviousScores(scores, highestScore) {
    const scoresList = document.getElementById('previousScoresList');
    if (!scoresList) return;

    if (!scores.length) {
        scoresList.innerHTML = '<p class="no-activities">No game scores yet. Start playing to see your progress.</p>';
        return;
    }

    const scoreCards = scores.map((scoreItem) => `
        <div class="score-card">
            <h4>${scoreItem.gameName || 'Game'}</h4>
            <p>Score: <strong>${scoreItem.score || 0}</strong></p>
            <p>Date: ${new Date(scoreItem.playedAt).toLocaleDateString()}</p>
        </div>
    `).join('');

    scoresList.innerHTML = `
        <div class="score-card">
            <h4>Highest Score</h4>
            <p><strong>${highestScore}</strong></p>
        </div>
        ${scoreCards}
    `;
}

function renderTotalLearningTime(totalSeconds) {
    const timeEl = document.getElementById('totalLearningTime');
    if (!timeEl) return;

    const minutes = Math.floor(Number(totalSeconds || 0) / 60);
    if (minutes < 60) {
        timeEl.textContent = `${minutes} mins`;
        return;
    }

    const hours = Math.floor(minutes / 60);
    const remainingMins = minutes % 60;
    timeEl.textContent = `${hours}h ${remainingMins}m`;
}

async function loadRecommendation() {
    const recommendationEl = document.getElementById('recommendationText');
    if (!recommendationEl) return;

    try {
        const result = await API.dashboard.getRecommendation();
        recommendationEl.textContent = result.recommendation || 'Keep practicing every subject daily!';
    } catch (error) {
        console.error('Error loading recommendation:', error);
        recommendationEl.textContent = 'Keep practicing every subject daily!';
    }
}

async function loadNotes() {
    const notesList = document.getElementById('notesList');
    if (!notesList) return;

    try {
        const notes = await API.notes.getNotes();
        if (!Array.isArray(notes) || notes.length === 0) {
            notesList.innerHTML = '<p class="no-activities">No notes yet. Add your first note above.</p>';
            return;
        }

        notesList.innerHTML = notes.map((note) => `
            <div class="note-card">
                <p>${escapeNoteContent(note.content || '')}</p>
                <small>${new Date(note.date).toLocaleString()}</small>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading notes:', error);
        notesList.innerHTML = '<p class="no-activities">Unable to load notes right now.</p>';
    }
}

function escapeNoteContent(content) {
    return String(content)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}
