function loadGrammarGame(container) {
    const levels = [
        { name: 'easy', label: 'Easy', seconds: 60, questionCount: 6 },
        { name: 'medium', label: 'Medium', seconds: 75, questionCount: 7 },
        { name: 'hard', label: 'Hard', seconds: 90, questionCount: 8 }
    ];

    let levelIndex = 0;
    let questions = [];
    let currentQuestionIndex = 0;
    let levelScore = 0;
    let overallCorrect = 0;
    let overallQuestions = 0;
    let selectedAnswer = null;
    let levelCompleted = false;

    container.innerHTML = `
        <div class="grammar-game-container">
            <div class="grammar-header-row">
                <div class="grammar-level-pill">Level: <strong id="grammarLevelName">Easy</strong></div>
                <div class="grammar-timer-pill">Time Left: <strong id="grammarTimeLeft">--</strong>s</div>
                <div class="grammar-score-pill">Score: <strong class="game-score">0</strong></div>
            </div>

            <div class="grammar-progress-wrap">
                <div class="grammar-progress-label">
                    <span id="grammarProgressText">Question 0 / 0</span>
                    <span id="grammarLevelProgressText">Level Progress 0%</span>
                </div>
                <div class="grammar-progress-track">
                    <div id="grammarProgressBar" class="grammar-progress-bar"></div>
                </div>
            </div>

            <div id="grammarContent" class="grammar-content">
                <div class="grammar-loading">Preparing your grammar challenge...</div>
            </div>
        </div>
    `;

    const levelEl = container.querySelector('#grammarLevelName');
    const timeEl = container.querySelector('#grammarTimeLeft');
    const progressTextEl = container.querySelector('#grammarProgressText');
    const levelProgressTextEl = container.querySelector('#grammarLevelProgressText');
    const progressBarEl = container.querySelector('#grammarProgressBar');
    const contentEl = container.querySelector('#grammarContent');

    function renderQuestion() {
        const q = questions[currentQuestionIndex];
        if (!q) {
            handleLevelComplete();
            return;
        }

        selectedAnswer = null;
        levelCompleted = false;
        const percent = Math.round((currentQuestionIndex / questions.length) * 100);
        progressTextEl.textContent = `Question ${currentQuestionIndex + 1} / ${questions.length}`;
        levelProgressTextEl.textContent = `Level Progress ${percent}%`;
        progressBarEl.style.width = `${percent}%`;

        contentEl.innerHTML = `
            <div class="grammar-question-type">${String(q.type || '').replace('_', ' ')}</div>
            <h3 class="grammar-question-title">${q.question}</h3>
            <div class="grammar-options">
                ${(q.options || []).map((opt, idx) => `
                    <button class="grammar-option-btn" data-index="${idx}" data-value="${String(opt).replace(/"/g, '&quot;')}">
                        ${opt}
                    </button>
                `).join('')}
            </div>
            <div id="grammarFeedback" class="grammar-feedback" aria-live="polite"></div>
            <div class="grammar-actions">
                <button id="grammarSubmitBtn" class="btn-submit-word" disabled>Submit Answer</button>
                <button id="grammarNextBtn" class="btn-play-again" disabled>Next Question</button>
            </div>
        `;

        const optionButtons = contentEl.querySelectorAll('.grammar-option-btn');
        const submitBtn = contentEl.querySelector('#grammarSubmitBtn');
        const nextBtn = contentEl.querySelector('#grammarNextBtn');
        const feedbackEl = contentEl.querySelector('#grammarFeedback');

        optionButtons.forEach((btn) => {
            btn.addEventListener('click', () => {
                if (levelCompleted) return;
                optionButtons.forEach((x) => x.classList.remove('selected'));
                btn.classList.add('selected');
                selectedAnswer = btn.getAttribute('data-value');
                submitBtn.disabled = false;
            });
        });

        submitBtn.addEventListener('click', () => {
            if (!selectedAnswer || levelCompleted) return;
            levelCompleted = true;
            const isCorrect = selectedAnswer === q.correctAnswer;
            overallQuestions += 1;
            if (isCorrect) {
                overallCorrect += 1;
                levelScore += 10;
                if (typeof addPoints === 'function') addPoints(10);
            }

            feedbackEl.className = `grammar-feedback ${isCorrect ? 'correct' : 'incorrect'}`;
            feedbackEl.innerHTML = `
                <p><strong>${isCorrect ? 'Correct!' : 'Incorrect.'}</strong></p>
                <p>Correct answer: <strong>${q.correctAnswer}</strong></p>
                <p>${q.explanation || ''}</p>
            `;

            optionButtons.forEach((btn) => {
                const value = btn.getAttribute('data-value');
                btn.disabled = true;
                if (value === q.correctAnswer) btn.classList.add('correct');
                if (value === selectedAnswer && value !== q.correctAnswer) btn.classList.add('wrong');
            });

            submitBtn.disabled = true;
            nextBtn.disabled = false;
        });

        nextBtn.addEventListener('click', () => {
            currentQuestionIndex += 1;
            renderQuestion();
        });
    }

    async function handleLevelComplete() {
        if (typeof window.stopGameTimer === 'function') {
            window.stopGameTimer();
        }
        const percent = 100;
        levelProgressTextEl.textContent = `Level Progress ${percent}%`;
        progressBarEl.style.width = `${percent}%`;

        const level = levels[levelIndex];
        const answered = Math.max(1, currentQuestionIndex);
        const levelAccuracy = Math.round((Math.min(levelScore / (answered * 10), 1)) * 100);

        try {
            await API.games.saveGrammarProgress({
                level: level.name,
                score: levelScore,
                accuracy: levelAccuracy
            });
        } catch (e) {
            console.error('Unable to save grammar level progress:', e);
        }

        contentEl.innerHTML = `
            <div class="grammar-level-complete">
                <h3>Level ${level.label} Complete!</h3>
                <p>Level score: <strong>${levelScore}</strong></p>
                <p>Accuracy: <strong>${levelAccuracy}%</strong></p>
                ${levelIndex < levels.length - 1
                    ? '<button id="grammarNextLevelBtn" class="btn-play-again">Start Next Level</button>'
                    : '<button id="grammarFinishBtn" class="btn-submit-word">Finish Game</button>'}
            </div>
        `;

        if (levelIndex < levels.length - 1) {
            const nextBtn = contentEl.querySelector('#grammarNextLevelBtn');
            if (nextBtn) {
                nextBtn.addEventListener('click', async () => {
                    levelIndex += 1;
                    await startLevel();
                });
            }
        } else {
            const finishBtn = contentEl.querySelector('#grammarFinishBtn');
            if (finishBtn) {
                finishBtn.addEventListener('click', () => finishGame());
            }
        }
    }

    async function startLevel() {
        const level = levels[levelIndex];
        levelScore = 0;
        currentQuestionIndex = 0;
        levelEl.textContent = level.label;
        timeEl.textContent = String(level.seconds);
        progressTextEl.textContent = `Question 0 / ${level.questionCount}`;
        levelProgressTextEl.textContent = 'Level Progress 0%';
        progressBarEl.style.width = '0%';
        contentEl.innerHTML = '<div class="grammar-loading">Loading dynamic questions...</div>';

        try {
            const resp = await API.games.getGrammarQuestions(level.name, level.questionCount);
            questions = Array.isArray(resp?.questions) ? resp.questions : [];
            if (!questions.length) {
                throw new Error('No grammar questions received.');
            }

            startTimer(
                level.seconds,
                (remaining) => {
                    timeEl.textContent = String(Math.max(0, remaining));
                },
                () => {
                    contentEl.innerHTML = `
                        <div class="grammar-timeup">
                            <h3>Time Up!</h3>
                            <p>Level timer ended. Moving to level summary.</p>
                            <button id="grammarTimeSummaryBtn" class="btn-submit-word">Continue</button>
                        </div>
                    `;
                    const btn = contentEl.querySelector('#grammarTimeSummaryBtn');
                    if (btn) btn.addEventListener('click', () => handleLevelComplete());
                }
            );

            renderQuestion();
        } catch (error) {
            console.error('Grammar level failed:', error);
            contentEl.innerHTML = `
                <div class="panel-card">
                    <h3>Unable to load grammar level</h3>
                    <p class="muted">${error.message || 'Please try again.'}</p>
                    <button id="retryGrammarBtn" class="btn-submit-word">Retry</button>
                </div>
            `;
            const retryBtn = contentEl.querySelector('#retryGrammarBtn');
            if (retryBtn) retryBtn.addEventListener('click', startLevel);
        }
    }

    async function finishGame() {
        if (typeof endGame === 'function') {
            await endGame('Grammar Improvement Game', overallCorrect * 10);
            return;
        }
        contentEl.innerHTML = `
            <div class="grammar-level-complete">
                <h3>Great job!</h3>
                <p>Total Correct: ${overallCorrect}/${overallQuestions}</p>
                <button onclick="closeGameModal()" class="btn-close-game">Close</button>
            </div>
        `;
    }

    startLevel();
}

window.loadGrammarGame = loadGrammarGame;
