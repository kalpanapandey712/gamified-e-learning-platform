// Hindi Game JavaScript

let currentQuestionIndex = 0;
let questions = [];
let score = 0;

function setHindiFeedback(type, message) {
    const feedback = document.getElementById('feedback');
    if (!feedback) return;
    feedback.className = `game-feedback ${type}`;
    feedback.innerHTML = message;
    feedback.style.display = 'block';
}

function clearHindiFeedback() {
    const feedback = document.getElementById('feedback');
    if (!feedback) return;
    feedback.className = 'game-feedback';
    feedback.innerHTML = '';
    feedback.style.display = 'none';
}

// Hindi vocabulary data
const hindiQuestions = [
    {
        word: "नमस्ते",
        options: ["Hello", "Goodbye", "Thank You", "Sorry"],
        correct: 0,
        meaning: "Hello"
    },
    {
        word: "धन्यवाद",
        options: ["Please", "Sorry", "Thank You", "Welcome"],
        correct: 2,
        meaning: "Thank You"
    },
    {
        word: "पानी",
        options: ["Fire", "Air", "Water", "Earth"],
        correct: 2,
        meaning: "Water"
    },
    {
        word: "खाना",
        options: ["Sleep", "Eat", "Drink", "Play"],
        correct: 1,
        meaning: "Eat"
    },
    {
        word: "स्कूल",
        options: ["Home", "Office", "School", "Hospital"],
        correct: 2,
        meaning: "School"
    },
    {
        word: "किताब",
        options: ["Pen", "Book", "Paper", "Notebook"],
        correct: 1,
        meaning: "Book"
    },
    {
        word: "अध्यापक",
        options: ["Student", "Doctor", "Engineer", "Teacher"],
        correct: 3,
        meaning: "Teacher"
    },
    {
        word: "मित्र",
        options: ["Enemy", "Friend", "Brother", "Sister"],
        correct: 1,
        meaning: "Friend"
    }
];

// Load Hindi Game
function loadHindiGame(container) {
    questions = [...hindiQuestions];
    currentQuestionIndex = 0;
    score = 0;
    gameScore = 0;
    clearHindiFeedback();
    
    container.innerHTML = `
        <div class="hindi-game-container">
            <div class="game-score">Score: <span class="game-score">0</span></div>
            <div class="game-progress">Question: <span id="currentQ">1</span>/${questions.length}</div>
            <div class="hindi-word" id="hindiWord"></div>
            <div class="hindi-options" id="hindiOptions"></div>
        </div>
    `;
    
    loadQuestion();
}

// Load current question
function loadQuestion() {
    if (currentQuestionIndex >= questions.length) {
        endHindiGame();
        return;
    }
    
    const question = questions[currentQuestionIndex];
    const hindiWordElement = document.getElementById('hindiWord');
    const optionsContainer = document.getElementById('hindiOptions');
    
    if (hindiWordElement) {
        hindiWordElement.innerHTML = `
            <h2>${question.word}</h2>
            <p>What is the meaning of this word?</p>
        `;
    }
    
    if (optionsContainer) {
        optionsContainer.innerHTML = question.options.map((opt, idx) => `
            <button class="hindi-option" onclick="checkHindiAnswer(${idx})">
                ${opt}
            </button>
        `).join('');
    }
}

// Check Hindi answer
function checkHindiAnswer(selectedIndex) {
    const question = questions[currentQuestionIndex];
    const isCorrect = selectedIndex === question.correct;
    
    const options = document.querySelectorAll('.hindi-option');
    options.forEach(btn => {
        btn.disabled = true;
    });
    
    if (isCorrect) {
        const points = 20;
        addPoints(points);
        score++;
        
        // Show correct animation
        options[selectedIndex].classList.add('correct');
        showToast(`Correct! +${points} points`, 'success');
        setHindiFeedback(
            'correct',
            `✔ Correct 🎉<br><small>${question.word} means "${question.meaning}".</small>`
        );
    } else {
        // Show wrong and correct answers
        options[selectedIndex].classList.add('wrong');
        options[question.correct].classList.add('correct');
        showToast(`Wrong! The correct answer is: ${question.options[question.correct]}`, 'error');
        setHindiFeedback(
            'wrong',
            `❌ Wrong<br><small>Correct answer: ${question.options[question.correct]}</small><br><small>Explanation: "${question.word}" means "${question.meaning}".</small>`
        );
    }
    
    // Update progress
    const currentQSpan = document.getElementById('currentQ');
    if (currentQSpan) {
        currentQSpan.textContent = currentQuestionIndex + 2;
    }
    
    // Move to next question after delay
    setTimeout(() => {
        currentQuestionIndex++;
        clearHindiFeedback();
        loadQuestion();
    }, 1500);
}

// End Hindi game
function endHindiGame() {
    const totalQuestions = questions.length;
    const accuracy = (score / totalQuestions) * 100;
    
    let bonus = 0;
    if (accuracy === 100) bonus = 100;
    else if (accuracy >= 80) bonus = 50;
    else if (accuracy >= 60) bonus = 30;
    else if (accuracy >= 40) bonus = 10;
    
    const totalScore = gameScore + bonus;

    (async () => {
        try {
            await API.games.saveScore({
                gameName: 'Hindi Shabd Gyan',
                score: totalScore,
                details: {
                    correctAnswers: score,
                    totalQuestions: totalQuestions,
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
                <h2>📚 Hindi Quiz Complete!</h2>
                <div class="final-score">
                    <p>Correct Answers: ${score}/${totalQuestions}</p>
                    <p>Accuracy: ${accuracy.toFixed(1)}%</p>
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
window.checkHindiAnswer = checkHindiAnswer;