// Dictionary JavaScript

let currentLanguage = 'english';
let recentSearches = [];

// DOM Elements
document.addEventListener('DOMContentLoaded', function() {
    initializeDictionary();
    loadWordOfDay();
    loadRecentSearches();
});

// Initialize Dictionary
function initializeDictionary() {
    // Setup language toggle
    const langBtns = document.querySelectorAll('.lang-btn');
    langBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            langBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentLanguage = btn.dataset.lang;
            localStorage.setItem('dictionaryLang', currentLanguage);
        });
    });
    
    // Setup search
    const searchBtn = document.getElementById('searchBtn');
    const searchInput = document.getElementById('wordSearch');
    
    if (searchBtn) {
        searchBtn.addEventListener('click', () => searchWord());
    }
    
    if (searchInput) {
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') searchWord();
        });
    }
    
    // Setup voice search
    const voiceBtn = document.getElementById('voiceSearchBtn');
    if (voiceBtn && 'webkitSpeechRecognition' in window) {
        voiceBtn.addEventListener('click', startVoiceSearch);
    } else if (voiceBtn) {
        voiceBtn.style.display = 'none';
    }
    
    // Setup popular words
    const popularWords = document.querySelectorAll('.popular-word');
    popularWords.forEach(word => {
        word.addEventListener('click', () => {
            document.getElementById('wordSearch').value = word.dataset.word;
            searchWord();
        });
    });
    
    // Load saved language preference
    const savedLang = localStorage.getItem('dictionaryLang');
    if (savedLang) {
        currentLanguage = savedLang;
        const activeBtn = document.querySelector(`.lang-btn[data-lang="${savedLang}"]`);
        if (activeBtn) {
            document.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('active'));
            activeBtn.classList.add('active');
        }
    }
}

// Search Word
async function searchWord() {
    const searchInput = document.getElementById('wordSearch');
    const word = searchInput.value.trim();
    
    if (!word) {
        showToast('Please enter a word to search', 'error');
        return;
    }
    
    // Show loading
    const resultsDiv = document.getElementById('searchResults');
    const resultsContent = document.getElementById('resultsContent');
    
    if (resultsDiv) resultsDiv.style.display = 'block';
    if (resultsContent) resultsContent.innerHTML = '<div class="loading">Searching...</div>';
    
    try {
        const result = await API.dictionary.searchWord(word, currentLanguage);
        
        if (result && result.found) {
            displaySearchResults(result);
            saveToRecentSearches(word);
        } else {
            if (resultsContent) {
                resultsContent.innerHTML = `
                    <div class="no-results">
                        <i class="fas fa-search"></i>
                        <p>No results found for "${word}"</p>
                        <p>Try checking the spelling or search for another word.</p>
                    </div>
                `;
            }
        }
    } catch (error) {
        console.error('Search error:', error);
        if (resultsContent) {
            resultsContent.innerHTML = `
                <div class="error">
                    <i class="fas fa-exclamation-circle"></i>
                    <p>Error searching for word. Please try again.</p>
                </div>
            `;
        }
    }
}

// Display Search Results
function displaySearchResults(result) {
    const resultsContent = document.getElementById('resultsContent');
    
    if (!resultsContent) return;
    
    resultsContent.innerHTML = `
        <div class="word-result">
            <div class="word-header">
                <h2>${result.word}</h2>
                <button class="btn-pronounce" onclick="pronounceWord('${result.word}')">
                    <i class="fas fa-volume-up"></i> Listen
                </button>
            </div>
            <div class="word-meaning">
                <h3>Meaning:</h3>
                <p>${result.meaning}</p>
            </div>
            ${result.example ? `
                <div class="word-example">
                    <h3>Example:</h3>
                    <p>"${result.example}"</p>
                </div>
            ` : ''}
            ${result.partOfSpeech ? `
                <div class="word-part">
                    <span class="part-badge">${result.partOfSpeech}</span>
                </div>
            ` : ''}
            ${Array.isArray(result.synonyms) && result.synonyms.length ? `
                <div class="word-synonyms">
                    <h3>Synonyms:</h3>
                    <p>${result.synonyms.slice(0, 6).join(', ')}</p>
                </div>
            ` : ''}
            <div class="word-actions">
                <button class="btn-favorite" onclick="addToFavorites('${result.word}')">
                    <i class="far fa-heart"></i> Save to Favorites
                </button>
            </div>
        </div>
    `;
}

// Pronounce Word
function pronounceWord(word) {
    if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(word);
        utterance.lang = currentLanguage === 'english' ? 'en-US' : 'hi-IN';
        utterance.rate = 0.9;
        window.speechSynthesis.speak(utterance);
    } else {
        showToast('Speech synthesis not supported in your browser', 'error');
    }
}

// Start Voice Search
function startVoiceSearch() {
    if (!('webkitSpeechRecognition' in window)) {
        showToast('Voice search not supported in your browser', 'error');
        return;
    }
    
    const recognition = new webkitSpeechRecognition();
    recognition.lang = currentLanguage === 'english' ? 'en-US' : 'hi-IN';
    recognition.continuous = false;
    recognition.interimResults = false;
    
    recognition.onstart = () => {
        showToast('Listening... Speak now', 'info');
    };
    
    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        document.getElementById('wordSearch').value = transcript;
        searchWord();
    };
    
    recognition.onerror = (event) => {
        showToast('Error: ' + event.error, 'error');
    };
    
    recognition.start();
}

// Save to Recent Searches
function saveToRecentSearches(word) {
    // Get existing searches
    let searches = JSON.parse(localStorage.getItem('recentSearches') || '[]');
    
    // Remove if exists
    searches = searches.filter(w => w !== word);
    
    // Add to beginning
    searches.unshift(word);
    
    // Keep only last 10
    searches = searches.slice(0, 10);
    
    localStorage.setItem('recentSearches', JSON.stringify(searches));
    loadRecentSearches();
}

// Load Recent Searches
function loadRecentSearches() {
    const recentContainer = document.getElementById('recentSearches');
    if (!recentContainer) return;
    
    const searches = JSON.parse(localStorage.getItem('recentSearches') || '[]');
    
    if (searches.length === 0) {
        recentContainer.innerHTML = '<p class="no-recent">No recent searches</p>';
        return;
    }
    
    recentContainer.innerHTML = searches.map(word => `
        <div class="recent-item" onclick="searchRecentWord('${word}')">
            <i class="fas fa-history"></i>
            <span>${word}</span>
        </div>
    `).join('');
}

// Search Recent Word
function searchRecentWord(word) {
    document.getElementById('wordSearch').value = word;
    searchWord();
}

// Load Word of the Day
async function loadWordOfDay() {
    const wordOfDayDiv = document.getElementById('wordOfDay');
    if (!wordOfDayDiv) return;
    
    try {
        const word = await API.dictionary.getWordOfDay();
        
        if (word) {
            wordOfDayDiv.innerHTML = `
                <div class="word-of-day-card">
                    <div class="word">${word.word}</div>
                    <div class="meaning">${word.meaning}</div>
                    <button class="btn-learn-more" onclick="searchWordDirect('${word.word}')">
                        Learn More <i class="fas fa-arrow-right"></i>
                    </button>
                </div>
            `;
        }
    } catch (error) {
        console.error('Error loading word of day:', error);
        wordOfDayDiv.innerHTML = `
            <div class="word-of-day-card">
                <div class="word">Education</div>
                <div class="meaning">The process of receiving or giving systematic instruction</div>
                <button class="btn-learn-more" onclick="searchWordDirect('Education')">
                    Learn More <i class="fas fa-arrow-right"></i>
                </button>
            </div>
        `;
    }
}

// Search Word Direct
function searchWordDirect(word) {
    document.getElementById('wordSearch').value = word;
    searchWord();
}

// Add to Favorites
async function addToFavorites(word) {
    try {
        await API.dictionary.addToFavorites(word);
        showToast(`"${word}" added to favorites!`, 'success');
    } catch (error) {
        console.error('Error adding to favorites:', error);
        showToast('Please login to save favorites', 'error');
    }
}

// Export for global use
window.searchWord = searchWord;
window.pronounceWord = pronounceWord;
window.startVoiceSearch = startVoiceSearch;
window.searchRecentWord = searchRecentWord;
window.addToFavorites = addToFavorites;
window.searchWordDirect = searchWordDirect;