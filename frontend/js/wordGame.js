// Word Game JavaScript

let currentWord = null;
let availableLetters = [];
let usedLetters = [];
let wordsFound = [];
let timeLeft = 90;

function setWordFeedback(type, message) {
    const feedback = document.getElementById('feedback');
    if (!feedback) return;
    feedback.className = `game-feedback ${type}`;
    feedback.innerHTML = message;
    feedback.style.display = 'block';
}

function clearWordFeedback() {
    const feedback = document.getElementById('feedback');
    if (!feedback) return;
    feedback.className = 'game-feedback';
    feedback.innerHTML = '';
    feedback.style.display = 'none';
}

// Word list for the game
const wordBank = {
    'LEARNING': ['LEARN', 'RAIN', 'RING', 'EARN', 'NEAR', 'LINE', 'LANE', 'GREEN', 'ANGEL'],
    'EDUCATION': ['EDUCATE', 'ACTION', 'NOTE', 'DANCE', 'COUNT', 'UNITED', 'CATION', 'AUDIO'],
    'KNOWLEDGE': ['KNOW', 'LEDGE', 'GOLD', 'NODE', 'KNOWLEDGE', 'DOG', 'LONG', 'WEDGE'],
    'STUDENT': ['STUDENT', 'STUDY', 'TEND', 'SEND', 'DENT', 'NEST', 'TUNE', 'DUST'],
    'TEACHER': ['TEACH', 'REACH', 'CHEER', 'HEART', 'CHART', 'TRACE', 'CATER', 'CREAT']
};

// Load Word Game
function loadWordGame(container) {
    // Select random base word
    const baseWords = Object.keys(wordBank);
    const baseWord = baseWords[Math.floor(Math.random() * baseWords.length)];
    currentWord = {
        base: baseWord,
        possibleWords: wordBank[baseWord]
    };
    
    // Create available letters from base word
    availableLetters = baseWord.split('');
    usedLetters = [];
    wordsFound = [];
    gameScore = 0;
    timeLeft = 90;
    clearWordFeedback();
    
    container.innerHTML = `
        <div class="word-game-container">
            <div class="game-score">Score: <span class="game-score">0</span></div>
            <div class="math-timer">Time: <span id="timer">90</span>s</div>
            <div class="target-word" id="targetWord">${baseWord}</div>
            <div class="letters-container" id="lettersContainer">
                ${shuffleArray([...availableLetters]).map(letter => `
                    <button class="letter-btn" onclick="selectLetter('${letter}')">${letter}</button>
                `).join('')}
            </div>
            <div class="selected-letters" id="selectedLetters"></div>
            <input type="text" id="wordInput" class="word-input" placeholder="Type your word here...">
            <button class="btn-submit-word" onclick="submitWord()">Submit Word</button>
            <div class="words-found">
                <h4>Words Found (${wordsFound.length}/${currentWord.possibleWords.length})</h4>
                <div id="wordsList" class="words-list"></div>
            </div>
        </div>
    `;
    
    // Add input event listener
    const wordInput = document.getElementById('wordInput');
    if (wordInput) {
        wordInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') submitWord();
        });
    }
    
    startWordTimer();
}

// Shuffle array
function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

// Select letter
function selectLetter(letter) {
    const wordInput = document.getElementById('wordInput');
    if (wordInput) {
        wordInput.value += letter;
        wordInput.focus();
    }
}

// Submit word
function submitWord() {
    const wordInput = document.getElementById('wordInput');
    const word = wordInput.value.toUpperCase().trim();
    wordInput.classList.remove('correct', 'wrong');
    
    if (!word) return;
    
    // Check if word is valid
    if (wordsFound.includes(word)) {
        showToast('You already found this word!', 'error');
        setWordFeedback('wrong', `❌ Wrong<br><small>"${word}" was already used. Try another word.</small>`);
        wordInput.classList.add('wrong');
        wordInput.value = '';
        return;
    }
    
    // Check if word can be formed from available letters
    const tempLetters = [...availableLetters];
    let canForm = true;
    
    for (let char of word) {
        const index = tempLetters.indexOf(char);
        if (index === -1) {
            canForm = false;
            break;
        }
        tempLetters.splice(index, 1);
    }
    
    if (!canForm) {
        showToast(`Cannot form "${word}" from available letters!`, 'error');
        setWordFeedback('wrong', `❌ Wrong<br><small>You cannot build "${word}" from these letters.</small>`);
        wordInput.classList.add('wrong');
        wordInput.value = '';
        return;
    }
    
    // Check if word is in possible words list
    if (currentWord.possibleWords.includes(word)) {
        wordsFound.push(word);
        const points = word.length * 10;
        addPoints(points);
        
        // Update words list
        updateWordsFound();
        
        showToast(`Great! +${points} points for "${word}"!`, 'success');
        setWordFeedback(
            'correct',
            `✔ Correct 🎉<br><small>"${word}" is a valid word.</small><br><small>Spelling check: ${word}</small>`
        );
        wordInput.classList.add('correct');
        wordInput.value = '';
        
        // Check if all words found
        if (wordsFound.length === currentWord.possibleWords.length) {
            endWordGame(true);
        }
    } else {
        showToast(`"${word}" is not a valid word for this puzzle!`, 'error');
        const hintWord = currentWord.possibleWords.find(validWord => !wordsFound.includes(validWord)) || currentWord.possibleWords[0];
        setWordFeedback(
            'wrong',
            `❌ Wrong<br><small>"${word}" is not in this puzzle list.</small><br><small>Try a valid spelling like: ${hintWord}</small>`
        );
        wordInput.classList.add('wrong');
        wordInput.value = '';
    }
}

// Update words found display
function updateWordsFound() {
    const wordsList = document.getElementById('wordsList');
    if (wordsList) {
        wordsList.innerHTML = wordsFound.map(word => `
            <span class="found-word">${word}</span>
        `).join('');
    }
    
    const wordsFoundSpan = document.querySelector('.words-found h4');
    if (wordsFoundSpan) {
        wordsFoundSpan.textContent = `Words Found (${wordsFound.length}/${currentWord.possibleWords.length})`;
    }
}

// Start word timer
function startWordTimer() {
    startTimer(90, (time) => {
        const timerElement = document.getElementById('timer');
        if (timerElement) {
            timerElement.textContent = time;
            if (time <= 10) {
                timerElement.style.color = '#d63031';
            }
        }
    }, () => {
        endWordGame(false);
    });
}

// End word game
function endWordGame(completed) {
    if (gameTimer) {
        clearInterval(gameTimer);
    }
    
    const totalPossible = currentWord.possibleWords.length;
    const found = wordsFound.length;
    const accuracy = (found / totalPossible) * 100;
    
    let bonus = 0;
    if (completed) bonus = 100;
    else if (accuracy >= 70) bonus = 50;
    else if (accuracy >= 50) bonus = 30;
    else if (accuracy >= 30) bonus = 10;
    
    const totalScore = gameScore + bonus;

    (async () => {
        try {
            await API.games.saveScore({
                gameName: 'Word Builder',
                score: totalScore,
                details: {
                    wordsFound: found,
                    totalWords: totalPossible,
                    accuracy: accuracy,
                    bonus: bonus,
                    completed: completed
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
                <h2>${completed ? '🎉 Perfect! 🎉' : '⏰ Time\'s Up!'}</h2>
                <div class="final-score">
                    <p>Words Found: ${found}/${totalPossible}</p>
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
window.selectLetter = selectLetter;
window.submitWord = submitWord;