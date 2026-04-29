// Memory Match Game JavaScript

let memoryDeck = [];
let flippedCards = [];
let matchedPairs = 0;
let moves = 0;

const memoryEmojis = ['🍎', '🧮', '📚', '🌍', '✏️', '🎯', '🔤', '🧠'];

function loadMemoryGame(container) {
    matchedPairs = 0;
    moves = 0;
    gameScore = 0;
    flippedCards = [];

    memoryDeck = shuffleDeck(
        [...memoryEmojis, ...memoryEmojis].map((emoji, index) => ({
            id: `${emoji}-${index}`,
            emoji,
            flipped: false,
            matched: false
        }))
    );

    container.innerHTML = `
        <div class="memory-game-container">
            <div class="memory-game-topbar">
                <div class="memory-pill">Pairs: <strong id="memoryPairs">0/${memoryEmojis.length}</strong></div>
                <div class="memory-pill">Moves: <strong id="memoryMoves">0</strong></div>
                <div class="memory-pill">Score: <strong class="game-score">0</strong></div>
            </div>
            <div class="memory-grid" id="memoryGrid"></div>
        </div>
    `;

    renderMemoryGrid();
}

function shuffleDeck(deck) {
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}

function renderMemoryGrid() {
    const grid = document.getElementById('memoryGrid');
    if (!grid) return;

    grid.innerHTML = memoryDeck.map((card) => `
        <button
            class="memory-card ${card.flipped || card.matched ? 'flipped' : ''} ${card.matched ? 'matched' : ''}"
            onclick="flipMemoryCard('${card.id}')"
            ${card.matched ? 'disabled' : ''}
        >
            <span>${card.flipped || card.matched ? card.emoji : '?'}</span>
        </button>
    `).join('');

    const movesEl = document.getElementById('memoryMoves');
    const pairsEl = document.getElementById('memoryPairs');
    if (movesEl) movesEl.textContent = moves;
    if (pairsEl) pairsEl.textContent = `${matchedPairs}/${memoryEmojis.length}`;
}

function flipMemoryCard(cardId) {
    if (flippedCards.length >= 2) return;

    const card = memoryDeck.find((c) => c.id === cardId);
    if (!card || card.flipped || card.matched) return;

    card.flipped = true;
    flippedCards.push(card);
    renderMemoryGrid();

    if (flippedCards.length === 2) {
        moves++;
        const [first, second] = flippedCards;

        if (first.emoji === second.emoji) {
            first.matched = true;
            second.matched = true;
            matchedPairs++;
            flippedCards = [];
            addPoints(20);
            renderMemoryGrid();

            if (matchedPairs === memoryEmojis.length) {
                endMemoryGame();
            }
        } else {
            setTimeout(() => {
                first.flipped = false;
                second.flipped = false;
                flippedCards = [];
                renderMemoryGrid();
            }, 700);
        }
    }
}

function endMemoryGame() {
    const accuracyBonus = Math.max(0, 120 - (moves - memoryEmojis.length) * 5);
    const totalScore = gameScore + accuracyBonus;

    (async () => {
        try {
            await API.games.saveScore({
                gameName: 'Memory Match',
                score: totalScore,
                details: {
                    moves,
                    matchedPairs,
                    bonus: accuracyBonus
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
            <h2>🧠 Memory Match Complete!</h2>
            <div class="final-score">
                <p>Pairs Matched: ${matchedPairs}/${memoryEmojis.length}</p>
                <p>Total Moves: ${moves}</p>
                <p>Score: ${gameScore}</p>
                <p>Bonus: +${accuracyBonus}</p>
                <p><strong>Total Score: ${totalScore}</strong></p>
            </div>
            <div class="game-over-buttons">
                <button onclick="openGameModal('memoryGame')" class="btn-play-again">
                    <i class="fas fa-redo"></i> Play Again
                </button>
                <button onclick="closeGameModal()" class="btn-close-game">
                    <i class="fas fa-times"></i> Close
                </button>
            </div>
        </div>
    `;
}

window.loadMemoryGame = loadMemoryGame;
window.flipMemoryCard = flipMemoryCard;
