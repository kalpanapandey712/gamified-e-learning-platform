// Math Game JavaScript

let currentQuestion = null;
let questionsAnswered = 0;
let correctAnswers = 0;

function setMathFeedback(type, message) {
    const feedback = document.getElementById('feedback');
    if (!feedback) return;
    feedback.className = `game-feedback ${type}`;
    feedback.innerHTML = message;
    feedback.style.display = 'block';
}

function clearMathFeedback() {
    const feedback = document.getElementById('feedback');
    if (!feedback) return;
    feedback.className = 'game-feedback';
    feedback.innerHTML = '';
    feedback.style.display = 'none';
}

// Load Math Game
function loadMathGame(container) {
    container.innerHTML = `
        <div class="math-game-container">
            <div class="math-score">Score: <span class="game-score">0</span></div>
            <div class="math-timer">Time: <span id="timer">60</span>s</div>
            <div class="math-question" id="question">Loading...</div>
            <div class="math-options" id="options"></div>
            <div class="math-progress">Question: <span id="currentQ">0</span>/10</div>
        </div>
    `;
    
    questionsAnswered = 0;
    correctAnswers = 0;
    gameScore = 0;
    clearMathFeedback();
    
    generateQuestion();
    if (typeof startTimer !== 'function') {
        console.error('startTimer() is not available. Ensure games.js is loaded before mathGame.js');
        container.innerHTML = '<p class="error">Unable to start Math game. Please refresh the page.</p>';
        return;
    }
    startMathTimer();
}

// Generate Math Question
function generateQuestion() {
    const operations = ['+', '-', '*'];
    const operation = operations[Math.floor(Math.random() * operations.length)];
    
    let num1, num2, answer;
    
    switch(operation) {
        case '+':
            num1 = Math.floor(Math.random() * 50) + 1;
            num2 = Math.floor(Math.random() * 50) + 1;
            answer = num1 + num2;
            break;
        case '-':
            num1 = Math.floor(Math.random() * 50) + 30;
            num2 = Math.floor(Math.random() * num1) + 1;
            answer = num1 - num2;
            break;
        case '*':
            num1 = Math.floor(Math.random() * 12) + 1;
            num2 = Math.floor(Math.random() * 12) + 1;
            answer = num1 * num2;
            break;
    }
    
    currentQuestion = {
        text: `${num1} ${operation} ${num2}`,
        answer: answer
    };
    
    // Generate options (including correct answer and 3 distractors)
    const options = [answer];
    while (options.length < 4) {
        const distractor = answer + (Math.floor(Math.random() * 10) + 1) * (Math.random() < 0.5 ? -1 : 1);
        if (!options.includes(distractor) && distractor > 0) {
            options.push(distractor);
        }
    }
    
    // Shuffle options
    for (let i = options.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [options[i], options[j]] = [options[j], options[i]];
    }
    
    // Update DOM
    const questionElement = document.getElementById('question');
    const optionsContainer = document.getElementById('options');
    
    if (questionElement) questionElement.textContent = currentQuestion.text;
    
    if (optionsContainer) {
        optionsContainer.innerHTML = options.map(opt => `
            <button class="math-option" onclick="checkMathAnswer(${opt})">${opt}</button>
        `).join('');
    }
}

// Check Math Answer
function checkMathAnswer(selectedAnswer) {
    const isCorrect = selectedAnswer === currentQuestion.answer;
    const options = document.querySelectorAll('.math-option');
    const selectedButton = Array.from(options).find(btn => parseInt(btn.textContent, 10) === selectedAnswer);
    const explanation = `${currentQuestion.text} = ${currentQuestion.answer}`;

    // Prevent double-click submissions while feedback is visible.
    options.forEach(btn => {
        btn.disabled = true;
    });
    
    if (isCorrect) {
        correctAnswers++;
        const points = 10;
        addPoints(points);
        showCorrectAnimation();
        if (selectedButton) selectedButton.classList.add('correct');
        setMathFeedback('correct', `✔ Correct 🎉<br><small>Explanation: ${explanation}</small>`);
    } else {
        showWrongAnimation();
        if (selectedButton) selectedButton.classList.add('wrong');
        setMathFeedback('wrong', `❌ Wrong<br><small>Correct answer: ${currentQuestion.answer}</small><br><small>Explanation: ${explanation}</small>`);
    }
    
    questionsAnswered++;
    
    // Update progress
    const currentQSpan = document.getElementById('currentQ');
    if (currentQSpan) currentQSpan.textContent = questionsAnswered;
    
    // Check if game should end
    if (questionsAnswered >= 10) {
        endMathGame();
    } else {
        setTimeout(() => {
            clearMathFeedback();
            generateQuestion();
        }, 900);
    }
}

// Show Correct Answer Animation
function showCorrectAnimation() {
    const options = document.querySelectorAll('.math-option');
    options.forEach(btn => {
        if (parseInt(btn.textContent) === currentQuestion.answer) {
            btn.classList.add('correct');
            setTimeout(() => btn.classList.remove('correct'), 500);
        }
    });
}

// Show Wrong Answer Animation
function showWrongAnimation() {
    const options = document.querySelectorAll('.math-option');
    options.forEach(btn => {
        if (parseInt(btn.textContent) === currentQuestion.answer) {
            btn.classList.add('correct');
        }
    });

    // Mark the selected wrong answer (best-effort: last clicked element)
    const active = document.activeElement;
    if (active && active.classList && active.classList.contains('math-option')) {
        active.classList.add('wrong');
    }
    
    setTimeout(() => {
        options.forEach(btn => {
            btn.classList.remove('correct', 'wrong');
        });
    }, 500);
}

// Start Math Timer
function startMathTimer() {
    startTimer(60, (time) => {
        const timerElement = document.getElementById('timer');
        if (timerElement) {
            timerElement.textContent = time;
            if (time <= 10) {
                timerElement.style.color = '#d63031';
            }
        }
    }, () => {
        endMathGame();
    });
}

// End Math Game
function endMathGame() {
    if (gameTimer) {
        clearInterval(gameTimer);
    }
    
    // Calculate bonus based on correct answers
    const accuracy = (correctAnswers / 10) * 100;
    let bonus = 0;
    
    if (accuracy === 100) bonus = 50;
    else if (accuracy >= 80) bonus = 30;
    else if (accuracy >= 60) bonus = 20;
    else if (accuracy >= 40) bonus = 10;
    
    const totalScore = gameScore + bonus;

    (async () => {
        try {
            await API.games.saveScore({
                gameName: 'Math Challenge',
                score: totalScore,
                details: {
                    correctAnswers: correctAnswers,
                    totalQuestions: 10,
                    accuracy: accuracy,
                    bonus: bonus
                }
            });
            if (typeof window.afterGameScoreSaved === 'function') {
                await window.afterGameScoreSaved();
            }
        } catch (err) {
            console.error('Save score failed:', err);
        }
    })();

    // Show game over
    const container = document.querySelector('.game-modal-body');
    if (container) {
        container.innerHTML = `
            <div class="game-over-container">
                <h2>📊 Math Challenge Complete!</h2>
                <div class="final-score">
                    <p>Correct Answers: ${correctAnswers}/10</p>
                    <p>Accuracy: ${accuracy}%</p>
                    <p>Score: ${gameScore}</p>
                    <p>Bonus: +${bonus}</p>
                    <p><strong>Total Score: ${totalScore}</strong></p>
                </div>
                <div class="game-over-buttons">
                    <button onclick="location.reload()" class="btn-play-again">
                        <i class="fas fa-redo"></i> Play Again
                    </button>
                    <button onclick="closeGameModal()" class="btn-close-game">
                        <i class="fas fa-times"></i> Close
                    </button>
                </div>
            </div>
        `;
    }
}

// Export for global use
window.checkMathAnswer = checkMathAnswer;
window.loadMathGame = loadMathGame;