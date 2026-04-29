// Spelling Bee JavaScript

let spellingWords = [];
let currentSpellingIndex = 0;
let spellingCorrect = 0;

const spellingBank = [
    { word: 'EDUCATION', hint: 'Process of learning in school' },
    { word: 'KNOWLEDGE', hint: 'Information and understanding' },
    { word: 'CHALLENGE', hint: 'A task that tests ability' },
    { word: 'LANGUAGE', hint: 'A system of communication' },
    { word: 'MATHEMATICS', hint: 'Subject of numbers and logic' },
    { word: 'QUESTION', hint: 'Something asked to get an answer' },
    { word: 'PROGRESS', hint: 'Forward improvement over time' },
    { word: 'DISCOVERY', hint: 'Finding something new' }
];

function loadSpellingGame(container) {
    spellingWords = shuffleWords([...spellingBank]).slice(0, 6);
    currentSpellingIndex = 0;
    spellingCorrect = 0;
    gameScore = 0;

    container.innerHTML = `
        <div class="spelling-game-container">
            <div class="spelling-topbar">
                <div class="memory-pill">Question: <strong id="spellingStep">1/${spellingWords.length}</strong></div>
                <div class="memory-pill">Correct: <strong id="spellingCorrect">0</strong></div>
                <div class="memory-pill">Score: <strong class="game-score">0</strong></div>
            </div>
            <div class="spelling-card">
                <p class="spelling-label">Unscramble this word:</p>
                <h3 id="jumbledWord"></h3>
                <p class="spelling-hint" id="spellingHint"></p>
                <input type="text" id="spellingInput" class="word-input" placeholder="Type correct spelling">
                <button class="btn-submit-word" onclick="submitSpellingAnswer()">Check Answer</button>
            </div>
        </div>
    `;

    const input = document.getElementById('spellingInput');
    if (input) {
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') submitSpellingAnswer();
        });
    }

    renderSpellingWord();
}

function shuffleWords(words) {
    for (let i = words.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [words[i], words[j]] = [words[j], words[i]];
    }
    return words;
}

function jumbleWord(word) {
    const chars = word.split('');
    for (let i = chars.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join('');
}

function renderSpellingWord() {
    if (currentSpellingIndex >= spellingWords.length) {
        endSpellingGame();
        return;
    }

    const current = spellingWords[currentSpellingIndex];
    const jumbledWord = document.getElementById('jumbledWord');
    const hint = document.getElementById('spellingHint');
    const step = document.getElementById('spellingStep');
    const input = document.getElementById('spellingInput');

    if (jumbledWord) jumbledWord.textContent = jumbleWord(current.word);
    if (hint) hint.textContent = `Hint: ${current.hint}`;
    if (step) step.textContent = `${currentSpellingIndex + 1}/${spellingWords.length}`;
    if (input) {
        input.value = '';
        input.focus();
    }
}

function submitSpellingAnswer() {
    const input = document.getElementById('spellingInput');
    if (!input) return;

    const answer = input.value.toUpperCase().trim();
    if (!answer) return;

    const current = spellingWords[currentSpellingIndex];
    if (answer === current.word) {
        spellingCorrect++;
        addPoints(25);
        showToast('Correct spelling! +25 points', 'success');
    } else {
        showToast(`Not quite. Correct answer: ${current.word}`, 'error');
    }

    const correctEl = document.getElementById('spellingCorrect');
    if (correctEl) correctEl.textContent = spellingCorrect;

    currentSpellingIndex++;
    renderSpellingWord();
}

function endSpellingGame() {
    const total = spellingWords.length;
    const accuracy = (spellingCorrect / total) * 100;
    let bonus = 0;
    if (accuracy === 100) bonus = 80;
    else if (accuracy >= 80) bonus = 50;
    else if (accuracy >= 60) bonus = 30;

    const totalScore = gameScore + bonus;

    (async () => {
        try {
            await API.games.saveScore({
                gameName: 'Spelling Bee',
                score: totalScore,
                details: {
                    correctAnswers: spellingCorrect,
                    totalQuestions: total,
                    accuracy,
                    bonus
                }
            });
            if (typeof window.afterGameScoreSaved === 'function') {
                await window.afterGameScoreSaved();
            }
        } catch (err) {
            console.error('Save score failed:', err);
        }
    })();

    const container = document.querySelector('.game-modal-body');
    if (!container) return;

    container.innerHTML = `
        <div class="game-over-container">
            <h2>🐝 Spelling Bee Complete!</h2>
            <div class="final-score">
                <p>Correct Words: ${spellingCorrect}/${total}</p>
                <p>Accuracy: ${accuracy.toFixed(1)}%</p>
                <p>Score: ${gameScore}</p>
                <p>Bonus: +${bonus}</p>
                <p><strong>Total Score: ${totalScore}</strong></p>
            </div>
            <div class="game-over-buttons">
                <button onclick="openGameModal('spellingGame')" class="btn-play-again">
                    <i class="fas fa-redo"></i> Play Again
                </button>
                <button onclick="closeGameModal()" class="btn-close-game">
                    <i class="fas fa-times"></i> Close
                </button>
            </div>
        </div>
    `;
}

window.loadSpellingGame = loadSpellingGame;
window.submitSpellingAnswer = submitSpellingAnswer;
