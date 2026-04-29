// Duolingo-style Lessons (simplified)

const LESSON_LEVELS = [
    { key: 'beginner', label: 'Beginner', icon: '🌱', order: 0 },
    { key: 'intermediate', label: 'Intermediate', icon: '🌿', order: 1 },
    { key: 'advanced', label: 'Advanced', icon: '⚡', order: 2 }
];

let lessonsData = []; // [{ id, title, level, description, questionPool: [...] }]
let progress = null; // { completedLessonIds, completedLevels, learningStreakDays, learningXpTotal }

// Attempt state (in-memory)
let lessonAttempt = {
    levelKey: null,
    lessonId: null,
    hearts: 3,
    xp: 0,
    questionIndex: 0,
    questions: []
};

let selectedAnswer = null;
let selectedMatchingMap = null; // leftId -> rightId
let submitted = false;

document.addEventListener('DOMContentLoaded', () => {
    if (!/lesson\.html/i.test(window.location.pathname) && !/lessons?/i.test(window.location.pathname)) {
        return;
    }
    initLessonsPage();
});

function getApiBase() {
    // api.js sets this to http://localhost:5000/api by default.
    return window.API_BASE_URL || 'http://localhost:5000/api';
}

function getAuthToken() {
    return localStorage.getItem('token') || null;
}

async function apiJson(path, options = {}) {
    const base = getApiBase().replace(/\/$/, '');
    const url = `${base}${path.startsWith('/') ? path : `/${path}`}`;
    const headers = {
        'Content-Type': 'application/json',
        ...(options.headers || {})
    };

    const token = getAuthToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const resp = await fetch(url, { ...options, headers });
    const text = await resp.text();
    let data = {};
    try {
        data = text ? JSON.parse(text) : {};
    } catch (e) {
        data = { message: text || 'Invalid server response' };
    }

    if (!resp.ok) {
        const msg = data?.message || data?.error || 'Request failed';
        const err = new Error(msg);
        err.status = resp.status;
        err.payload = data;
        throw err;
    }

    return data;
}

function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function normalizeAnswer(s) {
    return String(s || '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ');
}

async function initLessonsPage() {
    const statusEl = document.getElementById('lessonStatusText');
    const levelsGrid = document.getElementById('levelsGrid');
    const lessonsGrid = document.getElementById('lessonsGrid');
    const lessonGame = document.getElementById('lessonGame');

    if (!levelsGrid || !lessonsGrid || !lessonGame) return;

    // Reset view
    lessonsGrid.innerHTML = '';
    lessonGame.style.display = 'none';

    statusEl && (statusEl.textContent = 'Loading lessons...');
    try {
        const [lessonsResp, progressResp] = await Promise.allSettled([
            apiJson('/lessons', { method: 'GET' }),
            apiJson('/progress', { method: 'GET' })
        ]);

        lessonsData = lessonsResp.status === 'fulfilled'
            ? (lessonsResp.value?.lessons || lessonsResp.value?.data || lessonsResp.value?.items || [])
            : [];

        progress = progressResp.status === 'fulfilled'
            ? (progressResp.value?.progress || progressResp.value)
            : null;

        if (lessonsResp.status === 'rejected') {
            console.error('Lessons API connection failed:', lessonsResp.reason);
            if (statusEl) {
                statusEl.textContent = 'Connection failed. Check backend on http://localhost:5000 and refresh.';
            }
        }
    } catch (e) {
        // Non-blocking; we'll render locked beginner by default.
        console.error('Lessons init error:', e);
        if (statusEl) {
            statusEl.textContent = 'Connection failed. Check backend on http://localhost:5000 and refresh.';
        }
    }

    renderStreakAndXp();
    renderLevels();
    renderLessonsForLevel(LESSON_LEVELS[0].key);

    if (statusEl) {
        if (!lessonsData.length && !String(statusEl.textContent || '').toLowerCase().includes('connection failed')) {
            statusEl.textContent = 'No lessons available right now.';
        } else if (lessonsData.length) {
            statusEl.textContent = 'Select a level to begin.';
        }
    }
}

function getDefaultProgress() {
    return {
        completedLessonIds: [],
        completedLevelKeys: [],
        learningStreakDays: 0,
        learningXpTotal: 0
    };
}

function renderStreakAndXp() {
    const p = progress || getDefaultProgress();
    const streakEl = document.getElementById('lessonStreakValue');
    const xpEl = document.getElementById('lessonXpTotal');

    if (streakEl) streakEl.textContent = String(p.learningStreakDays || 0);
    if (xpEl) xpEl.textContent = String(p.learningXpTotal || 0);

    // 5-day streak note
    const streakNoteEl = document.getElementById('lessonStreakBonusText');
    if (streakNoteEl) {
        streakNoteEl.textContent = (p.learningStreakDays || 0) >= 5 ? '🔥 5-day streak bonus active!' : 'Reach 5 days to unlock bonus.';
    }
}

function isLevelCompleted(levelKey) {
    const p = progress || getDefaultProgress();
    const completedLevelKeys = Array.isArray(p.completedLevelKeys) ? p.completedLevelKeys : [];
    return completedLevelKeys.includes(levelKey);
}

function isLessonCompleted(lessonId) {
    const p = progress || getDefaultProgress();
    return (p.completedLessonIds || []).includes(lessonId);
}

function isLevelUnlocked(levelKey) {
    if (levelKey === 'beginner') return true;
    if (levelKey === 'intermediate') return isLevelCompleted('beginner');
    if (levelKey === 'advanced') return isLevelCompleted('beginner') && isLevelCompleted('intermediate');
    return false;
}

function renderLevels() {
    const levelsGrid = document.getElementById('levelsGrid');
    if (!levelsGrid) return;

    levelsGrid.innerHTML = LESSON_LEVELS.map((lvl) => {
        const unlocked = isLevelUnlocked(lvl.key);
        const completed = isLevelCompleted(lvl.key);
        const lockText = completed ? 'Completed' : unlocked ? 'Unlocked' : 'Locked';
        const lockIcon = completed ? '✅' : unlocked ? '🔓' : '🔒';

        return `
            <div class="lesson-level-card" data-level="${lvl.key}">
                <div class="lesson-level-top">
                    <div class="lesson-level-title">
                        <i aria-hidden="true">${lvl.icon}</i>
                        <span>${lvl.label}</span>
                    </div>
                    <span class="lesson-lock-pill">${lockIcon} ${lockText}</span>
                </div>
                <div class="lesson-level-meta">
                    ${
                        lvl.key === 'beginner'
                            ? 'Start here to build your base.'
                            : unlocked
                                ? 'Next step available.'
                                : 'Complete previous level to unlock.'
                    }
                </div>
                <div class="lesson-level-actions">
                    <button class="btn-secondary lesson-btn" type="button" data-action="select-level" ${unlocked ? '' : 'disabled'}>
                        ${completed ? 'View lessons' : unlocked ? 'Choose' : 'Locked'}
                    </button>
                </div>
            </div>
        `;
    }).join('');

    levelsGrid.querySelectorAll('[data-action="select-level"]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            const card = e.target.closest('[data-level]');
            if (!card) return;
            const levelKey = card.getAttribute('data-level');
            renderLessonsForLevel(levelKey);
        });
    });
}

function renderLessonsForLevel(levelKey) {
    const lessonsGrid = document.getElementById('lessonsGrid');
    const lessonStatus = document.getElementById('lessonStatusText');
    if (!lessonsGrid) return;

    const list = lessonsData.filter((l) => String(l.level || l.levelKey || l.level_name || '').toLowerCase() === levelKey);

    lessonsGrid.innerHTML = list.length
        ? list.map((lesson) => renderLessonCard(lesson)).join('')
        : `<div class="lesson-note">No lessons for this level yet.</div>`;

    wireLessonStartButtons();

    if (lessonStatus) {
        lessonStatus.textContent = isLevelUnlocked(levelKey)
            ? 'Pick a lesson to begin.'
            : 'Complete previous level to unlock.';
    }
}

function renderLessonCard(lesson) {
    const completed = isLessonCompleted(lesson.id);
    const btnLabel = completed ? 'Completed' : 'Start Lesson';

    return `
        <div class="lesson-item-card">
            <div class="lesson-item-title">${lesson.title || 'Untitled Lesson'}</div>
            <div class="lesson-item-desc">${escapeHtml(lesson.description || 'Short practice lesson') }</div>
            <div class="lesson-item-meta">
                <div>Questions: ${Array.isArray(lesson.questionPool) ? lesson.questionPool.length : 0}</div>
            </div>
            <div class="lesson-item-meta">
                <button class="btn-primary lesson-small-btn" type="button" data-action="start-lesson" data-lesson-id="${lesson.id}" ${completed ? 'disabled' : ''}>
                    ${btnLabel}
                </button>
            </div>
        </div>
    `;
}

function escapeHtml(value) {
    return String(value || '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

function wireLessonStartButtons() {
    document.querySelectorAll('[data-action="start-lesson"]').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
            const lessonId = e.target.getAttribute('data-lesson-id');
            if (!lessonId) return;
            const lesson = lessonsData.find((l) => String(l.id) === String(lessonId));
            if (!lesson) return;
            await startLesson(lesson);
        });
    });
}

async function startLesson(lesson) {
    // Lock view: clear current game UI.
    const lessonsGrid = document.getElementById('lessonsGrid');
    const lessonGame = document.getElementById('lessonGame');
    const lessonSummary = document.getElementById('lessonSummary');

    if (lessonSummary) lessonSummary.style.display = 'none';
    lessonsGrid && (lessonsGrid.style.display = 'none');
    lessonGame.style.display = 'block';

    // Reset attempt
    lessonAttempt = {
        levelKey: lesson.level,
        lessonId: lesson.id,
        hearts: 3,
        xp: 0,
        questionIndex: 0,
        questions: []
    };
    selectedAnswer = null;
    selectedMatchingMap = null;
    submitted = false;

    // Pick questions dynamically for this playthrough
    const pool = Array.isArray(lesson.questionPool) ? lesson.questionPool : lesson.questions || [];
    const picked = pickQuestionsForAttempt(pool);
    lessonAttempt.questions = picked;

    renderLessonTop();
    renderQuestion();

    // If user is coming daily, backend will update on progress start later.
    // We keep it simple for frontend: XP + completion is saved at end.
}

function pickQuestionsForAttempt(pool) {
    const safePool = Array.isArray(pool) ? pool : [];
    const shuffled = shuffle(safePool);

    // Ensure at least one question of each type if possible.
    const byType = (t) => shuffled.filter((q) => String(q.type).toLowerCase() === t);
    const mcq = byType('mcq')[0];
    const matching = byType('matching')[0];
    const fill = byType('fill_blank')[0] || byType('fill in the blanks')[0];

    const picked = [];
    if (mcq) picked.push(mcq);
    if (matching) picked.push(matching);
    if (fill) picked.push(fill);

    // Add more random questions up to 5.
    const rest = shuffled.filter((q) => !picked.includes(q));
    const remaining = Math.max(2, 5 - picked.length);
    picked.push(...rest.slice(0, remaining));

    // Shuffle final order so it feels dynamic.
    return shuffle(picked).slice(0, 5);
}

function renderLessonTop() {
    const heartsValue = document.getElementById('lessonHeartsValue');
    const xpValue = document.getElementById('lessonXpValue');
    const progressBar = document.getElementById('lessonProgressBar');
    const progressText = document.getElementById('lessonProgressText');

    if (heartsValue) heartsValue.textContent = '❤️'.repeat(Math.max(0, lessonAttempt.hearts));
    if (xpValue) xpValue.textContent = `${lessonAttempt.xp} XP`;

    const qCount = lessonAttempt.questions.length || 0;
    const idx = lessonAttempt.questionIndex || 0;
    const percent = qCount ? Math.round((idx / qCount) * 100) : 0;
    if (progressBar) progressBar.style.width = `${percent}%`;
    if (progressText) progressText.textContent = `Question ${Math.min(idx + 1, qCount)} / ${qCount}`;
}

function setSubmitEnabled(enabled) {
    const submitBtn = document.getElementById('lessonSubmitBtn');
    if (submitBtn) submitBtn.disabled = !enabled;
}

function renderQuestion() {
    const card = document.getElementById('lessonQuestionCard');
    const feedback = document.getElementById('lessonFeedback');
    const nextBtn = document.getElementById('lessonNextBtn');
    const submitBtn = document.getElementById('lessonSubmitBtn');

    feedback && (feedback.className = 'lesson-feedback');
    if (feedback) feedback.classList.remove('show', 'correct', 'wrong');

    if (nextBtn) nextBtn.style.display = 'none';
    if (submitBtn) submitBtn.disabled = false;

    const q = lessonAttempt.questions[lessonAttempt.questionIndex];
    if (!q) return endLessonIfFinished();

    submitted = false;
    selectedAnswer = null;
    selectedMatchingMap = {};

    renderLessonTop();

    const qType = String(q.type || '').toLowerCase();
    let questionHtml = '';

    if (qType === 'mcq') {
        questionHtml = `
            <div class="lesson-question-type">MCQ</div>
            <div class="lesson-question-text">${escapeHtml(q.question || q.prompt || q.questionText || 'Choose the correct answer')}</div>
            <div class="lesson-options">
                ${(q.options || []).map((opt, idx) => `
                    <button type="button" class="lesson-option-btn" data-mcq-index="${idx}">${escapeHtml(opt)}</button>
                `).join('')}
            </div>
        `;
    } else if (qType === 'matching') {
        const pairs = Array.isArray(q.pairs) ? q.pairs : (q.matches || []);
        const left = pairs.map((p) => p.left);
        const correctMap = {};
        pairs.forEach((p) => { correctMap[String(p.left)] = String(p.right); });

        const rightPool = shuffle(Array.from(new Set(pairs.map((p) => String(p.right)))));
        questionHtml = `
            <div class="lesson-question-type">Word Matching</div>
            <div class="lesson-question-text">${escapeHtml(q.question || q.prompt || 'Match the words')}</div>
            <div class="lesson-matching-grid">
                <div class="lesson-match-col">
                    <h4>Left</h4>
                    ${left.map((l) => `
                        <div class="lesson-match-row">
                            <div class="lesson-match-left">${escapeHtml(l)}</div>
                        </div>
                    `).join('')}
                </div>
                <div class="lesson-match-col">
                    <h4>Right</h4>
                    ${left.map((l) => `
                        <div class="lesson-match-row">
                            <select class="lesson-match-select" data-left="${String(l).replace(/"/g, '&quot;')}">
                                ${rightPool.map((r) => `<option value="${escapeHtml(String(r))}">${escapeHtml(String(r))}</option>`).join('')}
                            </select>
                        </div>
                    `).join('')}
                </div>
            </div>
            <div style="display:none;" id="lessonCorrectMatching">${escapeHtml(JSON.stringify(correctMap))}</div>
        `;
    } else if (qType === 'fill_blank' || qType === 'fill in the blanks') {
        const before = q.before || '';
        const after = q.after || '';
        const sentence = q.sentence || '';
        const fillValue = q.correctAnswer || q.answer || '';

        // If backend stores `sentence` with "__", split it.
        let parts = { before, after };
        if (sentence && sentence.includes('__')) {
            const split = sentence.split('__');
            parts = { before: split[0], after: split.slice(1).join('__') };
        }
        questionHtml = `
            <div class="lesson-question-type">Fill in the Blank</div>
            <div class="lesson-question-text">${escapeHtml(parts.before)}<span style="color:var(--primary-pink);font-weight:900;"> __ </span>${escapeHtml(parts.after)}</div>
            <div class="lesson-options">
                <input class="lesson-fill-input" type="text" id="lessonFillInput" placeholder="Type the missing word..." />
            </div>
            <div style="display:none;" id="lessonCorrectFill">${escapeHtml(String(fillValue))}</div>
        `;
    } else {
        questionHtml = `
            <div class="lesson-question-type">Question</div>
            <div class="lesson-question-text">${escapeHtml(q.question || 'Question not recognized')}</div>
        `;
    }

    card.innerHTML = questionHtml;

    // Wire inputs per question type
    if (qType === 'mcq') {
        card.querySelectorAll('[data-mcq-index]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (submitted) return;
                card.querySelectorAll('[data-mcq-index]').forEach((x) => x.classList.remove('selected'));
                btn.classList.add('selected');
                selectedAnswer = Number(btn.getAttribute('data-mcq-index'));
                setSubmitEnabled(true);
            });
        });
        setSubmitEnabled(false);
    }

    if (qType === 'matching') {
        card.querySelectorAll('.lesson-match-select').forEach((sel) => {
            sel.addEventListener('change', () => {
                selectedMatchingMap = selectedMatchingMap || {};
                const leftKey = sel.getAttribute('data-left');
                selectedMatchingMap[leftKey] = sel.value;
                setSubmitEnabled(true);
            });
        });

        // Initialize mapping with current dropdown defaults so users can submit immediately.
        selectedMatchingMap = {};
        card.querySelectorAll('.lesson-match-select').forEach((sel) => {
            const leftKey = sel.getAttribute('data-left');
            selectedMatchingMap[leftKey] = sel.value;
        });
        setSubmitEnabled(true);
    }

    if (qType === 'fill_blank' || qType === 'fill in the blanks') {
        const input = card.querySelector('#lessonFillInput');
        if (input) {
            input.addEventListener('input', () => {
                setSubmitEnabled(Boolean(input.value && input.value.trim().length));
            });
        }
        setSubmitEnabled(false);
    }

    const submitBtn2 = document.getElementById('lessonSubmitBtn');
    if (submitBtn2) submitBtn2.onclick = () => submitCurrentAnswer(q);
}

function showFeedback(isCorrect, message, correctAnswerText) {
    const feedback = document.getElementById('lessonFeedback');
    if (!feedback) return;
    feedback.classList.add('show', isCorrect ? 'correct' : 'wrong');
    feedback.innerHTML = `
        <p style="font-weight:900;margin-bottom:0.3rem;">${isCorrect ? '✅ Correct!' : '❌ Incorrect!'}</p>
        <p>${escapeHtml(message || '')}</p>
        ${
            correctAnswerText
                ? `<p style="margin-top:0.4rem;"><strong>Correct Answer:</strong> ${escapeHtml(correctAnswerText)}</p>`
                : ''
        }
    `;
}

function getCorrectMatchingMap(q) {
    const el = document.getElementById('lessonCorrectMatching');
    if (!el) return {};
    try {
        return JSON.parse(el.textContent);
    } catch (e) {
        return {};
    }
}

function getCorrectFillAnswer() {
    const el = document.getElementById('lessonCorrectFill');
    if (!el) return '';
    return String(el.textContent || '').trim();
}

async function submitCurrentAnswer(q) {
    if (submitted) return;
    submitted = true;

    const qType = String(q.type || '').toLowerCase();
    let isCorrect = false;
    let correctText = '';

    if (qType === 'mcq') {
        const correctIndex = Number(q.correctIndex ?? q.answerIndex ?? -1);
        isCorrect = Number(selectedAnswer) === correctIndex;
        correctText = (q.options && q.options[correctIndex]) ? q.options[correctIndex] : String(q.correctAnswer || '');
    } else if (qType === 'matching') {
        const correctMap = getCorrectMatchingMap(q);
        const pairs = Array.isArray(q.pairs) ? q.pairs : [];
        const leftKeys = pairs.map((p) => String(p.left));
        isCorrect = leftKeys.every((leftKey) => normalizeAnswer(selectedMatchingMap[leftKey]) === normalizeAnswer(String(correctMap[leftKey])));
        correctText = pairs.map((p) => `${p.left} → ${p.right}`).join(', ');
    } else if (qType === 'fill_blank' || qType === 'fill in the blanks') {
        const inputVal = document.getElementById('lessonFillInput')?.value || '';
        const correctAnswer = getCorrectFillAnswer();
        isCorrect = normalizeAnswer(inputVal) === normalizeAnswer(correctAnswer);
        correctText = correctAnswer;
    }

    if (isCorrect) {
        lessonAttempt.xp += 10;
        playSound('correct');
        showFeedback(true, 'Nice work!', correctText);
    } else {
        lessonAttempt.hearts -= 1;
        playSound('wrong');
        showFeedback(false, 'Try again on the next question.', correctText);
    }

    renderLessonTop();

    const heartsZero = lessonAttempt.hearts <= 0;
    if (heartsZero) {
        // Restart lesson on 0 hearts
        const card = document.getElementById('lessonQuestionCard');
        if (card) {
            card.innerHTML = `<div class="lesson-question-type">Hearts depleted</div><div class="lesson-question-text">No hearts left. Restarting lesson...</div>`;
        }

        setSubmitEnabled(false);
        const nextBtn = document.getElementById('lessonNextBtn');
        if (nextBtn) nextBtn.style.display = 'none';

        setTimeout(() => {
            lessonAttempt.hearts = 3;
            lessonAttempt.xp = 0;
            lessonAttempt.questionIndex = 0;
            selectedAnswer = null;
            selectedMatchingMap = {};
            submitted = false;
            renderLessonTop();
            renderQuestion();
        }, 1200);
        return;
    }

    // Next question or finish
    lessonAttempt.questionIndex += 1;
    const qCount = lessonAttempt.questions.length || 0;

    const nextBtn = document.getElementById('lessonNextBtn');
    if (nextBtn) {
        if (lessonAttempt.questionIndex >= qCount) {
            nextBtn.style.display = 'none';
            endLesson();
        } else {
            nextBtn.style.display = 'inline-flex';
            nextBtn.onclick = () => {
                nextBtn.style.display = 'none';
                renderQuestion();
            };
        }
    } else {
        // fallback
        if (lessonAttempt.questionIndex < qCount) renderQuestion();
        else endLesson();
    }
}

async function endLesson() {
    const totalQ = lessonAttempt.questions.length || 0;
    const badgeName = `Lesson: ${getLessonTitle()} Badge`;
    const rewardName = `Level ${String(lessonAttempt.levelKey || '')} Reward`;

    // Save progress (backend will handle badge/reward logic)
    let saveResp = null;
    try {
        saveResp = await apiJson('/progress', {
            method: 'POST',
            body: JSON.stringify({
                levelKey: lessonAttempt.levelKey,
                lessonId: lessonAttempt.lessonId,
                completed: true,
                xpEarned: lessonAttempt.xp
            })
        });

        // Refresh progress after saving
        const p = await apiJson('/progress', { method: 'GET' });
        progress = p?.progress || p;
        renderStreakAndXp();
    } catch (e) {
        console.error('Progress save failed:', e);
    }

    const summaryEl = document.getElementById('lessonSummary');
    const lessonGame = document.getElementById('lessonGame');
    const nextBtn = document.getElementById('lessonNextBtn');
    const submitBtn = document.getElementById('lessonSubmitBtn');

    if (submitBtn) submitBtn.disabled = true;
    if (nextBtn) nextBtn.style.display = 'none';

    const earnedBadges = (saveResp && Array.isArray(saveResp.earnedBadges)) ? saveResp.earnedBadges : [];
    const earnedRewards = (saveResp && Array.isArray(saveResp.earnedRewards)) ? saveResp.earnedRewards : [];

    const badgesHtml = earnedBadges.length
        ? `<div class="lesson-badge-list">${earnedBadges.map((b) => `
            <div class="lesson-badge-item">
                <div><i class="${b.icon || 'fas fa-medal'}"></i> ${escapeHtml(b.name || 'Badge')}</div>
            </div>
        `).join('')}</div>`
        : `<div class="lesson-note">Badge unlocked! (Saved)</div>`;

    const rewardsHtml = earnedRewards.length
        ? `<div class="lesson-badge-list">${earnedRewards.map((r) => `
            <div class="lesson-badge-item">
                <div><i class="${r.icon || 'fas fa-trophy'}"></i> ${escapeHtml(r.name || 'Reward')}</div>
            </div>
        `).join('')}</div>`
        : `<div class="lesson-note">Level reward earned! (Saved)</div>`;

    if (summaryEl) {
        summaryEl.style.display = 'block';
        summaryEl.innerHTML = `
            <div class="lesson-question-type">Lesson Complete</div>
            <div class="lesson-question-text">Great job! 🎉</div>
            <p style="color:var(--text-light);margin-bottom:1rem;">
                Total XP: <strong>${lessonAttempt.xp}</strong> (Correct answers: ${lessonAttempt.xp / 10})
            </p>
            <div style="margin-top:0.5rem;">
                <h3 style="font-size:1.05rem;margin-bottom:0.6rem;">Badges</h3>
                ${badgesHtml}
            </div>
            <div style="margin-top:1rem;">
                <h3 style="font-size:1.05rem;margin-bottom:0.6rem;">Rewards</h3>
                ${rewardsHtml}
            </div>
            <div style="margin-top:1.2rem;">
                <button id="lessonBackBtn" class="btn-secondary lesson-small-btn" type="button">Back to lessons</button>
            </div>
        `;
    }

    if (lessonGame) lessonGame.style.display = 'block';
    const backBtn = document.getElementById('lessonBackBtn');
    if (backBtn) {
        backBtn.onclick = () => {
            if (summaryEl) summaryEl.style.display = 'none';
            const lessonsGrid = document.getElementById('lessonsGrid');
            if (lessonsGrid) lessonsGrid.style.display = 'grid';
            if (lessonGame) lessonGame.style.display = 'none';
            renderLevels();
            renderLessonsForLevel(lessonAttempt.levelKey);
            // Keep level selection simple: show current level lessons
        };
    }
}

function getLessonTitle() {
    const l = lessonsData.find((x) => String(x.id) === String(lessonAttempt.lessonId));
    return l?.title || 'Lesson';
}

function endLessonIfFinished() {
    if (lessonAttempt.questionIndex >= (lessonAttempt.questions.length || 0)) {
        endLesson();
        return true;
    }
    return false;
}

// Sounds (Web Audio oscillator — no extra files)
let audioCtx = null;
function playSound(type) {
    try {
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        const freq = type === 'correct' ? 660 : 220;
        const duration = type === 'correct' ? 0.11 : 0.18;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        osc.start(now);
        osc.stop(now + duration);
    } catch (e) {
        // Sound is optional; ignore failures.
    }
}

// Restart button
document.addEventListener('click', (e) => {
    const btn = e.target.closest('#lessonRestartBtn');
    if (!btn) return;
    if (!lessonAttempt.lessonId) return;

    lessonAttempt.hearts = 3;
    lessonAttempt.xp = 0;
    lessonAttempt.questionIndex = 0;
    selectedAnswer = null;
    selectedMatchingMap = {};
    submitted = false;
    renderLessonTop();
    renderQuestion();
});

