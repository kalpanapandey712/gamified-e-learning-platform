// Puzzle Game (Four Pictures One Word) JavaScript

let currentPuzzle = null;
let puzzles = [];
let currentPuzzleIndex = 0;
let score = 0;

// Puzzle data
const puzzleData = [
    {
        images: ['🌞', '🌻', '🍦', '🏖️'],
        word: "SUMMER",
        accepted: ['SUMMER'],
        hint: "Hot season with sun and beach"
    },
    {
        images: ['📚', '✏️', '🎓', '🏫'],
        word: "SCHOOL",
        accepted: ['SCHOOL'],
        hint: "Place where children learn"
    },
    {
        images: ['🍎', '🍌', '🍊', '🍇'],
        word: "FRUIT",
        accepted: ['FRUIT', 'FRUITS'],
        hint: "Healthy food that grows on trees"
    },
    {
        images: ['🐶', '🐱', '🐭', '🐰'],
        word: "ANIMALS",
        accepted: ['ANIMAL', 'ANIMALS'],
        hint: "Living creatures with four legs"
    },
    {
        images: ['🚗', '✈️', '🚲', '🚢'],
        word: "VEHICLE",
        accepted: ['VEHICLE', 'VEHICLES', 'TRANSPORT'],
        hint: "Used for transportation"
    },
    {
        images: ['🎵', '🎸', '🥁', '🎹'],
        word: "MUSIC",
        accepted: ['MUSIC'],
        hint: "Art form with sounds and rhythm"
    },
    {
        images: ['⚽', '🏀', '🎾', '🏈'],
        word: "SPORTS",
        accepted: ['SPORT', 'SPORTS', 'GAME', 'GAMES'],
        hint: "Physical activities and games"
    }
];

// Load Puzzle Game
function loadPuzzleGame(container) {
    puzzles = [...puzzleData];
    currentPuzzleIndex = 0;
    score = 0;
    gameScore = 0;
    
    container.innerHTML = `
        <div class="puzzle-game-container">
            <div class="game-score">Score: <span class="game-score">0</span></div>
            <div class="game-progress">Puzzle: <span id="currentPuzzle">1</span>/${puzzles.length}</div>
            <div class="puzzle-images" id="puzzleImages"></div>
            <div class="puzzle-hint" id="puzzleHint"></div>
            <input type="text" id="puzzleAnswer" class="puzzle-answer" placeholder="Enter your answer...">
            <button class="btn-submit-answer" onclick="checkPuzzleAnswer()">Submit Answer</button>
        </div>
    `;
    
    loadPuzzle();
    
    // Add enter key listener
    const answerInput = document.getElementById('puzzleAnswer');
    if (answerInput) {
        answerInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') checkPuzzleAnswer();
        });
    }
}

// Load current puzzle
function loadPuzzle() {
    if (currentPuzzleIndex >= puzzles.length) {
        endPuzzleGame();
        return;
    }
    
    currentPuzzle = puzzles[currentPuzzleIndex];
    const puzzleImages = document.getElementById('puzzleImages');
    const puzzleHint = document.getElementById('puzzleHint');
    const answerInput = document.getElementById('puzzleAnswer');
    
    if (puzzleImages) {
        puzzleImages.innerHTML = currentPuzzle.images.map(image => `
            <div class="puzzle-image">
                <div style="font-size: 4rem;">${image}</div>
            </div>
        `).join('');
    }
    
    if (puzzleHint) {
        puzzleHint.innerHTML = `<p><strong>Hint:</strong> ${currentPuzzle.hint}</p>`;
    }
    
    if (answerInput) {
        answerInput.value = '';
        answerInput.focus();
    }
}

// Check puzzle answer
function checkPuzzleAnswer() {
    const answerInput = document.getElementById('puzzleAnswer');
    const userAnswer = answerInput.value.toUpperCase().trim();
    const acceptedAnswers = currentPuzzle.accepted || [currentPuzzle.word];
    const isCorrect = acceptedAnswers.includes(userAnswer);
    
    if (isCorrect) {
        const points = 50;
        addPoints(points);
        score++;
        
        showToast(`Correct! +${points} points`, 'success');
        
        // Move to next puzzle
        currentPuzzleIndex++;
        
        // Update progress
        const currentPuzzleSpan = document.getElementById('currentPuzzle');
        if (currentPuzzleSpan) {
            currentPuzzleSpan.textContent = currentPuzzleIndex + 1;
        }
        
        loadPuzzle();
    } else {
        showToast(`Wrong! The correct answer was: ${currentPuzzle.word}`, 'error');
        
        // Show correct answer and move to next after delay
        setTimeout(() => {
            currentPuzzleIndex++;
            const currentPuzzleSpan = document.getElementById('currentPuzzle');
            if (currentPuzzleSpan) {
                currentPuzzleSpan.textContent = currentPuzzleIndex + 1;
            }
            loadPuzzle();
        }, 2000);
    }
}

// End puzzle game
function endPuzzleGame() {
    const totalPuzzles = puzzles.length;
    const accuracy = (score / totalPuzzles) * 100;
    
    let bonus = 0;
    if (accuracy === 100) bonus = 150;
    else if (accuracy >= 80) bonus = 80;
    else if (accuracy >= 60) bonus = 50;
    else if (accuracy >= 40) bonus = 20;
    
    const totalScore = gameScore + bonus;

    (async () => {
        try {
            await API.games.saveScore({
                gameName: 'Four Pictures One Word',
                score: totalScore,
                details: {
                    correctAnswers: score,
                    totalPuzzles: totalPuzzles,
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
                <h2>🧩 Puzzle Game Complete!</h2>
                <div class="final-score">
                    <p>Correct Answers: ${score}/${totalPuzzles}</p>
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
window.checkPuzzleAnswer = checkPuzzleAnswer;