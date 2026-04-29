// Daily Quiz Page Logic

let quizStartTime = null;
let currentQuiz = null; // { dateKey, questions: [...] }
let selectedAnswers = new Map(); // questionId -> selectedIndex

document.addEventListener('DOMContentLoaded', () => {
    if (!/daily-quiz\.html/i.test(window.location.pathname)) return;
    initDailyQuiz();
});

async function initDailyQuiz() {
    quizStartTime = Date.now();
    await Promise.all([loadQuizProgress(), loadTodayQuiz()]);

    const submitBtn = document.getElementById('submitQuizBtn');
    if (submitBtn) {
        submitBtn.addEventListener('click', submitQuiz);
    }
}

async function loadQuizProgress() {
    try {
        const p = await API.dailyQuiz.getProgress();
        if (!p || p.success === false) return;
        renderStreak(p.quizStreakDays || 0, p.weeklyGoalCompleted || 0, p.weeklyGoalTarget || 5);
    } catch (e) {
        // non-blocking
    }
}

function renderStreak(streakDays, weeklyCompleted, weeklyTarget) {
    const streakEl = document.getElementById('quizStreakValue');
    const weeklyEl = document.getElementById('weeklyGoalText');
    if (streakEl) streakEl.textContent = String(streakDays || 0);
    if (weeklyEl) weeklyEl.textContent = `Weekly goal: ${weeklyCompleted || 0}/${weeklyTarget || 5}`;
}

async function loadTodayQuiz() {
    const statusEl = document.getElementById('quizStatus');
    const dateEl = document.getElementById('quizDate');
    const container = document.getElementById('quizQuestions');
    const submitBtn = document.getElementById('submitQuizBtn');

    if (statusEl) statusEl.textContent = 'Loading quiz…';
    if (container) container.innerHTML = '';
    if (submitBtn) submitBtn.disabled = true;

    try {
        const data = await API.dailyQuiz.getToday();
        if (!data || data.success === false) {
            if (statusEl) statusEl.textContent = data?.message || 'Unable to load quiz.';
            return;
        }

        currentQuiz = data;
        if (dateEl) dateEl.textContent = data.dateKey;

        if (data.alreadyAttempted) {
            if (statusEl) statusEl.textContent = '✅ You already attempted today’s quiz. Come back tomorrow!';
        } else {
            if (statusEl) statusEl.textContent = 'Answer all questions and submit.';
        }

        renderQuestions(data.questions || [], Boolean(data.alreadyAttempted));
        updateSubmitEnabled();
    } catch (error) {
        if (statusEl) statusEl.textContent = error?.message || 'Unable to load quiz.';
    }
}

function renderQuestions(questions, disabled) {
    const container = document.getElementById('quizQuestions');
    if (!container) return;

    if (!questions.length) {
        container.innerHTML = '<p class="quiz-status">No questions available today.</p>';
        return;
    }

    container.innerHTML = questions.map((q, idx) => {
        const qid = q.id;
        const topicLabel = (q.topic || 'gk').toUpperCase();
        const options = (q.options || []).map((opt, i) => {
            return `
                <button
                    type="button"
                    class="option-btn"
                    data-qid="${qid}"
                    data-index="${i}"
                    ${disabled ? 'disabled' : ''}
                >
                    ${escapeHtml(opt)}
                </button>
            `;
        }).join('');

        return `
            <div class="question-card" data-qid="${qid}">
                <div class="question-meta">Q${idx + 1} • ${topicLabel}</div>
                <div class="question-title">${escapeHtml(q.questionText || '')}</div>
                <div class="options-grid">
                    ${options}
                </div>
            </div>
        `;
    }).join('');

    // Bind option clicks
    container.addEventListener('click', (e) => {
        const btn = e.target.closest('.option-btn');
        if (!btn || btn.disabled) return;
        const qid = btn.dataset.qid;
        const selectedIndex = Number(btn.dataset.index);
        selectOption(qid, selectedIndex);
    });
}

function selectOption(questionId, selectedIndex) {
    selectedAnswers.set(String(questionId), Number(selectedIndex));

    // Update UI selection styles
    const card = document.querySelector(`.question-card[data-qid="${cssEscape(questionId)}"]`);
    if (!card) return;
    card.querySelectorAll('.option-btn').forEach((b) => b.classList.remove('selected'));
    const chosen = card.querySelector(`.option-btn[data-index="${selectedIndex}"]`);
    if (chosen) chosen.classList.add('selected');

    updateSubmitEnabled();
}

function updateSubmitEnabled() {
    const submitBtn = document.getElementById('submitQuizBtn');
    if (!submitBtn) return;
    if (!currentQuiz || currentQuiz.alreadyAttempted) {
        submitBtn.disabled = true;
        return;
    }
    const total = (currentQuiz.questions || []).length;
    submitBtn.disabled = selectedAnswers.size < total;
}

async function submitQuiz() {
    const statusEl = document.getElementById('quizStatus');
    const submitBtn = document.getElementById('submitQuizBtn');
    if (!currentQuiz || currentQuiz.alreadyAttempted) return;

    const questions = currentQuiz.questions || [];
    const answers = questions.map((q) => ({
        questionId: q.id,
        selectedIndex: selectedAnswers.get(String(q.id))
    }));

    const durationSeconds = quizStartTime ? Math.floor((Date.now() - quizStartTime) / 1000) : 0;

    if (submitBtn) submitBtn.disabled = true;
    if (statusEl) statusEl.textContent = 'Submitting…';

    try {
        const result = await API.dailyQuiz.submitAttempt({ answers, durationSeconds });
        if (!result || result.success === false) {
            if (statusEl) statusEl.textContent = result?.message || 'Unable to submit quiz.';
            if (submitBtn) submitBtn.disabled = false;
            return;
        }

        if (statusEl) {
            statusEl.textContent = `🎉 Submitted! Your score: ${result.score}/${result.totalQuestions} • Streak: ${result.quizStreakDays}🔥`;
        }

        currentQuiz.alreadyAttempted = true;
        await loadQuizProgress();
        updateSubmitEnabled();
    } catch (error) {
        if (statusEl) statusEl.textContent = error?.message || 'Unable to submit quiz.';
        if (submitBtn) submitBtn.disabled = false;
    }
}

function escapeHtml(value) {
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

function cssEscape(value) {
    // Minimal safe selector escape for IDs
    return String(value).replaceAll('"', '\\"');
}

