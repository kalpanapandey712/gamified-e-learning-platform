// Games Management JavaScript

// Global game state
let currentGame = null;
let gameScore = 0;
let gameTimer = null;
let timeRemaining = 0;
let gameStartTime = null;

// DOM Elements
document.addEventListener('DOMContentLoaded', function() {
    initializeGames();
    setupCategoryFilters();
    loadLeaderboard();
    loadUserGameStats();
});

// Initialize Games
function initializeGames() {
    // Setup game modal close
    const modal = document.getElementById('gameModal');
    const closeBtn = document.querySelector('.close-modal');
    
    if (closeBtn) {
        closeBtn.onclick = () => closeGameModal();
    }
    
    window.onclick = (event) => {
        if (event.target === modal) {
            closeGameModal();
        }
    };
}

// Setup Category Filters
function setupCategoryFilters() {
    const categoryBtns = document.querySelectorAll('.category-btn');
    const gameCards = document.querySelectorAll('.game-card');
    
    categoryBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // Update active button
            categoryBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            // Filter games
            const category = btn.dataset.category;
            gameCards.forEach(card => {
                if (category === 'all' || card.dataset.category === category) {
                    card.style.display = 'block';
                } else {
                    card.style.display = 'none';
                }
            });
        });
    });
}

// Open Game Modal
function openGameModal(gameType) {
    const modal = document.getElementById('gameModal');
    const gameTitle = document.getElementById('gameTitle');
    const gameBody = document.getElementById('gameModalBody');
    
    // Reset game state
    gameScore = 0;
    gameStartTime = Date.now();
    
    // Load appropriate game
    try {
        switch(gameType) {
            case 'mathGame':
                gameTitle.textContent = '🧮 Quick Math Challenge';
                if (typeof loadMathGame !== 'function') {
                    throw new Error('Math game failed to load (loadMathGame not found).');
                }
                loadMathGame(gameBody);
                break;
        case 'wordGame':
            gameTitle.textContent = '📖 Word Builder Game';
            loadWordGame(gameBody);
            break;
        case 'hindiGame':
            gameTitle.textContent = '🇮🇳 Hindi Shabd Gyan';
            loadHindiGame(gameBody);
            break;
        case 'memoryGame':
            gameTitle.textContent = '🧠 Memory Match Game';
            loadMemoryGame(gameBody);
            break;
        case 'puzzleGame':
            gameTitle.textContent = '🖼️ Four Pictures One Word';
            loadPuzzleGame(gameBody);
            break;
        case 'spellingGame':
            gameTitle.textContent = '🐝 Spelling Bee';
            loadSpellingGame(gameBody);
            break;
        case 'grammarGame':
            gameTitle.textContent = '✍️ Grammar Improvement Game';
            if (typeof loadGrammarGame !== 'function') {
                throw new Error('Grammar game failed to load (loadGrammarGame not found).');
            }
            loadGrammarGame(gameBody);
            break;
        default:
            gameBody.innerHTML = '<p>Game not found</p>';
        }
    } catch (error) {
        console.error(error);
        gameBody.innerHTML = `
            <div class="panel-card">
                <h3>Unable to start game</h3>
                <p class="muted">${error.message || 'Unknown error'}</p>
                <button class="btn-submit-word" onclick="location.reload()">Refresh</button>
            </div>
        `;
    }
    
    modal.style.display = 'block';
}

// Close Game Modal
function closeGameModal() {
    const modal = document.getElementById('gameModal');
    if (gameTimer) {
        clearInterval(gameTimer);
    }
    modal.style.display = 'none';
}

function stopGameTimer() {
    if (gameTimer) {
        clearInterval(gameTimer);
        gameTimer = null;
    }
}

// Load Leaderboard
async function loadLeaderboard() {
    const container = document.getElementById('leaderboardContainer');
    if (!container) return;
    
    try {
        const leaderboard = await API.games.getLeaderboard('all', 10);
        
        if (leaderboard && leaderboard.length > 0) {
            container.innerHTML = leaderboard.map((player, index) => `
                <div class="leaderboard-item top-${index + 1}">
                    <div class="leaderboard-rank">#${index + 1}</div>
                    <div class="leaderboard-name">
                        <i class="fas fa-user"></i> ${player.name}
                    </div>
                    <div class="leaderboard-score">
                        <i class="fas fa-star"></i> ${player.totalScore} pts
                    </div>
                </div>
            `).join('');
        } else {
            container.innerHTML = '<p class="no-data">No scores yet. Be the first to play!</p>';
        }
    } catch (error) {
        console.error('Error loading leaderboard:', error);
        container.innerHTML = '<p class="error">Unable to load leaderboard</p>';
    }
}

// Load User Game Stats
async function loadUserGameStats() {
    const totalPointsDisplay = document.getElementById('totalPointsDisplay');
    if (!totalPointsDisplay) return;

    try {
        const stats = await API.games.getUserScores();
        const totalPoints = stats.reduce((sum, game) => sum + game.totalScore, 0);
        totalPointsDisplay.textContent = totalPoints;
    } catch (error) {
        console.error('Error loading game stats:', error);
    }
}

/** After a score is saved: sync dashboard fields if present and refresh games header totals */
async function afterGameScoreSaved() {
    try {
        if (typeof window.loadUserData === 'function') {
            await window.loadUserData();
        }
        await loadUserGameStats();
    } catch (e) {
        console.error('After game save refresh failed:', e);
    }
}

// Update Score Display
function updateScoreDisplay() {
    const scoreElement = document.querySelector('.game-score');
    if (scoreElement) {
        scoreElement.textContent = gameScore;
    }
}

// Add Points
function addPoints(points) {
    gameScore += points;
    updateScoreDisplay();
    
    // Show points animation
    showPointsAnimation(points);
}

// Show Points Animation
function showPointsAnimation(points) {
    const animation = document.createElement('div');
    animation.className = 'points-animation';
    animation.innerHTML = `+${points}`;
    animation.style.position = 'absolute';
    animation.style.color = '#ff6b9d';
    animation.style.fontWeight = 'bold';
    animation.style.fontSize = '1.5rem';
    animation.style.pointerEvents = 'none';
    animation.style.animation = 'floatUp 1s ease-out';
    
    const gameContainer = document.querySelector('.game-modal-body');
    if (gameContainer) {
        gameContainer.appendChild(animation);
        setTimeout(() => animation.remove(), 1000);
    }
}

// Start Timer
function startTimer(duration, onTick, onComplete) {
    timeRemaining = duration;
    
    if (gameTimer) {
        clearInterval(gameTimer);
    }
    
    gameTimer = setInterval(() => {
        timeRemaining--;
        
        if (onTick) {
            onTick(timeRemaining);
        }
        
        if (timeRemaining <= 0) {
            clearInterval(gameTimer);
            if (onComplete) {
                onComplete();
            }
        }
    }, 1000);
}

// End Game
async function endGame(gameName, baseScore) {
    // Calculate bonus based on score
    let bonus = 0;
    if (gameScore >= 100) bonus = 50;
    else if (gameScore >= 70) bonus = 30;
    else if (gameScore >= 50) bonus = 20;
    else if (gameScore >= 30) bonus = 10;
    
    const totalScore = gameScore + bonus;
    const timeSpentSeconds = gameStartTime ? Math.floor((Date.now() - gameStartTime) / 1000) : 0;
    
    // Save score to backend
    try {
        await API.games.saveScore({
            gameName: gameName,
            score: totalScore,
            details: {
                baseScore: baseScore,
                bonus: bonus,
                timeSpent: timeSpentSeconds,
                timestamp: new Date().toISOString()
            }
        });
        await afterGameScoreSaved();
    } catch (e) {
        console.error('Save score failed:', e);
        if (typeof showToast === 'function') {
            showToast(e?.message || 'Unable to save score. Please login again.', 'error');
        }
    }

    // Show game over modal
    showGameOverModal(gameName, totalScore, bonus);
}

// Show Game Over Modal
function showGameOverModal(gameName, score, bonus) {
    const modal = document.getElementById('gameModal');
    const gameBody = document.getElementById('gameModalBody');
    
    gameBody.innerHTML = `
        <div class="game-over-container">
            <h2>🎮 Game Over!</h2>
            <div class="final-score">
                <p>Your Score: <strong>${score}</strong></p>
                ${bonus > 0 ? `<p>Bonus: +${bonus}</p>` : ''}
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

// Export functions
window.openGameModal = openGameModal;
window.closeGameModal = closeGameModal;
window.afterGameScoreSaved = afterGameScoreSaved;
window.stopGameTimer = stopGameTimer;