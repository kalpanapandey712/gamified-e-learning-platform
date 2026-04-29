// Main JavaScript for Learnified

// Global Variables
let currentUser = null;
let currentLanguage = 'english';
let isDarkMode = false;

// DOM Elements
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    setupEventListeners();
    checkAuthStatus();
    loadUserData();
});

// Refetch dashboard when returning via back/forward cache (e.g. from games)
window.addEventListener('pageshow', function (event) {
    // Always re-check auth on bfcache restore so back button can't reopen protected pages
    if (event.persisted) {
        checkAuthStatus();
        loadUserData();
    }
});

// Initialize App
function initializeApp() {
    // Check for saved theme preference
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        toggleDarkMode();
    }
    
    // Check for saved language preference
    const savedLanguage = localStorage.getItem('language');
    if (savedLanguage) {
        currentLanguage = savedLanguage;
    }
    
    // Add loading animation
    addLoadingAnimation();
}

// Setup Event Listeners
function setupEventListeners() {
    // Mobile menu toggle
    const menuToggle = document.getElementById('menuToggle');
    if (menuToggle) {
        menuToggle.addEventListener('click', toggleMobileMenu);
    }
    
    // Dark mode toggle
    const darkModeToggle = document.getElementById('darkModeToggle');
    if (darkModeToggle) {
        darkModeToggle.addEventListener('click', toggleDarkMode);
    }
    
    // Language toggle
    const languageToggle = document.getElementById('languageToggle');
    if (languageToggle) {
        languageToggle.addEventListener('click', toggleLanguage);
    }
    
    // Logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
    
    // Daily challenge button
    const dailyChallenge = document.getElementById('dailyChallenge');
    if (dailyChallenge) {
        dailyChallenge.addEventListener('click', startDailyChallenge);
    }
}

// Mobile Menu Toggle
function toggleMobileMenu() {
    const navLinks = document.querySelector('.nav-links');
    const navButtons = document.querySelector('.nav-buttons');
    
    if (navLinks) navLinks.classList.toggle('active');
    if (navButtons) navButtons.classList.toggle('active');
}

// Dark Mode Toggle
function toggleDarkMode() {
    isDarkMode = !isDarkMode;
    document.body.classList.toggle('dark-mode');
    localStorage.setItem('theme', isDarkMode ? 'dark' : 'light');
    
    const icon = document.querySelector('#darkModeToggle i');
    if (icon) {
        icon.className = isDarkMode ? 'fas fa-sun' : 'fas fa-moon';
    }
}

// Language Toggle
function toggleLanguage() {
    currentLanguage = currentLanguage === 'english' ? 'hindi' : 'english';
    localStorage.setItem('language', currentLanguage);
    
    // Update UI text based on language
    updateUIText();
    
    showToast(`Language changed to ${currentLanguage}`, 'success');
}

// Update UI Text based on language
function updateUIText() {
    const elements = document.querySelectorAll('[data-en]');
    elements.forEach(element => {
        const text = currentLanguage === 'english' ? element.getAttribute('data-en') : element.getAttribute('data-hi');
        if (text) element.textContent = text;
    });
}

// Check Authentication Status
function checkAuthStatus() {
    const token = localStorage.getItem('token') || localStorage.getItem('firebaseIdToken');
    const user = localStorage.getItem('user');
    
    if (token && user) {
        currentUser = JSON.parse(user);
        // Role guard: admin should never use student pages
        const page = window.location.pathname;
        if (currentUser?.role === 'admin' && page.includes('/pages/') && !page.includes('admin-')) {
            window.location.href = 'admin-dashboard.html';
            return;
        }
        updateNavForLoggedInUser();
    } else {
        updateNavForLoggedOutUser();
    }
}

// Update Navigation for Logged In User
function updateNavForLoggedInUser() {
    const navButtons = document.getElementById('navButtons');
    const userNameSpan = document.getElementById('userName');
    
    if (navButtons) {
        navButtons.innerHTML = `
            <span class="user-name">👋 ${currentUser?.fullName || 'Student'}</span>
            <button id="logoutBtn" class="btn-logout"><i class="fas fa-sign-out-alt"></i> Logout</button>
        `;
        
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', handleLogout);
        }
    }
    
    if (userNameSpan && currentUser) {
        userNameSpan.textContent = currentUser.fullName;
    }
}

// Update Navigation for Logged Out User
function updateNavForLoggedOutUser() {
    const navButtons = document.getElementById('navButtons');
    
    if (navButtons) {
        navButtons.innerHTML = `
            <a href="pages/login.html" class="btn-login">Login</a>
            <a href="pages/signup.html" class="btn-signup">Sign Up</a>
        `;
    }
}

// Handle Logout
function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('rememberMe');
    localStorage.removeItem('signupRole');
    currentUser = null;
    
    showToast('Logged out successfully!', 'success');
    
    setTimeout(() => {
        window.location.href = 'role-select.html';
    }, 700);
}

// Shared logout for admin/student pages
window.performLogout = handleLogout;

// Load User Data
async function loadUserData() {
    const token = localStorage.getItem('token') || localStorage.getItem('firebaseIdToken');
    if (!token) return;
    if (!currentUser) {
        checkAuthStatus();
    }
    if (!currentUser) return;

    try {
        const raw = await API.progress.getProgress();
        const data = normalizeProgressPayload(raw);
        updateDashboardData(data);
        await loadQuizProgressForDashboard();
        await loadStudentMaterials();
    } catch (error) {
        console.error('Error loading user data:', error);
    }
}

async function loadQuizProgressForDashboard() {
    const streakEl = document.getElementById('quizStreak');
    if (!streakEl) return;
    if (!window.API?.dailyQuiz?.getProgress) return;

    try {
        const p = await API.dailyQuiz.getProgress();
        if (p && p.success !== false) {
            streakEl.textContent = String(p.quizStreakDays || 0);
        }
    } catch (e) {
        // Keep non-blocking
    }
}

async function loadStudentMaterials() {
    const container = document.getElementById('studentMaterialsGrid');
    if (!container) return;

    try {
        const materials = await API.materials.getMyMaterials('all');
        if (!materials || materials.length === 0) {
            container.innerHTML = '<p class="no-activities">No study materials uploaded for your class yet.</p>';
            return;
        }

        container.innerHTML = materials.slice(0, 6).map((m) => {
            const subject = (m.subject || '').toUpperCase();
            const desc = (m.description || '').trim();
            const safeDesc = desc.length > 90 ? `${desc.slice(0, 90)}...` : desc;
            const apiOrigin = typeof window.getApiServerOrigin === 'function'
                ? window.getApiServerOrigin()
                : 'http://localhost:5000';
            const pdfUrl = `${apiOrigin}${m.fileUrl}`;
            return `
                <div class="material-card">
                    <h4><i class="fas fa-file-pdf"></i> ${escapeHtml(m.title || 'Untitled')}</h4>
                    <div class="material-meta">${subject} • Class ${m.grade}</div>
                    <div class="material-meta">${escapeHtml(safeDesc || 'PDF study material uploaded by admin.')}</div>
                    <div class="material-actions">
                        <a class="material-btn primary" href="${pdfUrl}" target="_blank" rel="noopener noreferrer">
                            <i class="fas fa-eye"></i> View
                        </a>
                        <a class="material-btn secondary" href="${pdfUrl}" download>
                            <i class="fas fa-download"></i> Download
                        </a>
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Error loading student materials:', error);
        container.innerHTML = '<p class="no-activities">Unable to load materials right now.</p>';
    }
}

function escapeHtml(value) {
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

/**
 * Backend returns { stats, progress, badges, recentActivities }.
 * Dashboard UI expects flat stats and subject keys aligned to progress bar ids.
 */
function normalizeProgressPayload(raw) {
    const stats = raw && raw.stats ? raw.stats : {};
    const progress = raw && raw.progress ? raw.progress : {};
    let badgeNames = [];
    if (raw && Array.isArray(raw.badges)) {
        badgeNames = raw.badges
            .map((b) => (typeof b === 'string' ? b : b && b.name))
            .filter(Boolean);
    }
    return {
        totalPoints: stats.totalPoints ?? 0,
        gamesPlayed: stats.gamesPlayed ?? 0,
        highestScore: stats.highestScore ?? 0,
        level: stats.currentLevel ?? 1,
        streakDays: stats.streakDays ?? 0,
        learningXpTotal: stats.learningXpTotal ?? 0,
        mathProgress: progress.math ?? 0,
        englishProgress: progress.english ?? 0,
        hindiProgress: progress.hindi ?? 0,
        gkProgress: progress.gk ?? 0,
        badges: badgeNames,
        recentActivities: (raw && raw.recentActivities) || []
    };
}

// Update Dashboard Data
function updateDashboardData(data) {
    const welcomeName = document.getElementById('welcomeName');
    if (welcomeName && currentUser && currentUser.fullName) {
        welcomeName.textContent = currentUser.fullName;
    }

    // Update stats
    const totalPoints = document.getElementById('totalPoints');
    const gamesPlayed = document.getElementById('gamesPlayed');
    const highestScore = document.getElementById('highestScore');
    const level = document.getElementById('level');
    const streakDays = document.getElementById('streakDays');
    const learningXpTotalEl = document.getElementById('learningXpTotal');

    if (totalPoints) totalPoints.textContent = data.totalPoints ?? 0;
    if (gamesPlayed) gamesPlayed.textContent = data.gamesPlayed ?? 0;
    if (highestScore) highestScore.textContent = data.highestScore ?? 0;
    if (level) level.textContent = data.level ?? 1;
    if (streakDays) streakDays.textContent = data.streakDays ?? 0;
    if (learningXpTotalEl) learningXpTotalEl.textContent = data.learningXpTotal ?? 0;

    // Update progress bars
    updateProgressBar('mathProgress', data.mathProgress ?? 0);
    updateProgressBar('englishProgress', data.englishProgress ?? 0);
    updateProgressBar('hindiProgress', data.hindiProgress ?? 0);
    updateProgressBar('gkProgress', data.gkProgress ?? 0);

    displayBadges(data.badges || []);
    displayRecentActivities(data.recentActivities);
}

// Update Progress Bar
function updateProgressBar(elementId, percentage) {
    const element = document.getElementById(elementId);
    if (element) {
        element.style.width = `${percentage}%`;
        const percentSpan = element.parentElement.parentElement.querySelector('.progress-percent');
        if (percentSpan) percentSpan.textContent = `${percentage}%`;
    }
}

// Display Badges
function displayBadges(badges) {
    const container = document.getElementById('badgesContainer');
    if (!container) return;
    
    const badgeList = [
        { name: 'Quick Learner', icon: 'fas fa-bolt', condition: 'Complete 10 games' },
        { name: 'Math Master', icon: 'fas fa-calculator', condition: 'Score 1000 in Math' },
        { name: 'Word Wizard', icon: 'fas fa-book', condition: 'Score 1000 in English' },
        { name: 'Hindi Scholar', icon: 'fas fa-language', condition: 'Score 1000 in Hindi' },
        { name: '7 Day Streak', icon: 'fas fa-fire', condition: 'Play 7 days in a row' },
        { name: 'Perfect Score', icon: 'fas fa-star', condition: 'Get 100% in any game' }
    ];
    
    container.innerHTML = badgeList.map(badge => `
        <div class="badge-card ${badges.includes(badge.name) ? '' : 'locked'}">
            <i class="${badge.icon}"></i>
            <h4>${badge.name}</h4>
            <p>${badge.condition}</p>
        </div>
    `).join('');
}

// Display Recent Activities
function displayRecentActivities(activities) {
    const container = document.getElementById('activityList');
    if (!container) return;
    
    if (!activities || activities.length === 0) {
        container.innerHTML = '<p class="no-activities">No recent activities. Start playing games!</p>';
        return;
    }
    
    container.innerHTML = activities.map(activity => {
        const kind = activity.kind || activity.type;
        return `
        <div class="activity-item">
            <div class="activity-icon">
                <i class="${getActivityIcon(kind)}"></i>
            </div>
            <div class="activity-details">
                <h4>${activity.title}</h4>
                <p>${activity.description}</p>
            </div>
            <div class="activity-time">
                ${getTimeAgo(activity.timestamp)}
            </div>
        </div>
    `;
    }).join('');
}

// Get Activity Icon
function getActivityIcon(type) {
    const icons = {
        'game': 'fas fa-gamepad',
        'book': 'fas fa-book',
        'quiz': 'fas fa-question-circle',
        'achievement': 'fas fa-trophy'
    };
    return icons[type] || 'fas fa-star';
}

// Get Time Ago String
function getTimeAgo(timestamp) {
    const seconds = Math.floor((new Date() - new Date(timestamp)) / 1000);
    
    const intervals = {
        year: 31536000,
        month: 2592000,
        week: 604800,
        day: 86400,
        hour: 3600,
        minute: 60
    };
    
    for (const [unit, secondsInUnit] of Object.entries(intervals)) {
        const interval = Math.floor(seconds / secondsInUnit);
        if (interval >= 1) {
            return `${interval} ${unit}${interval === 1 ? '' : 's'} ago`;
        }
    }
    
    return 'Just now';
}

// Show Toast Notification
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i>
        <span>${message}</span>
    `;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// Add Loading Animation
function addLoadingAnimation() {
    const loadingOverlay = document.createElement('div');
    loadingOverlay.className = 'loading-overlay';
    loadingOverlay.innerHTML = '<div class="spinner"></div>';
    
    window.addEventListener('load', () => {
        setTimeout(() => {
            loadingOverlay.remove();
        }, 500);
    });
}

// Start Daily Challenge
function startDailyChallenge() {
    showToast('Daily challenge started! Complete 3 games today for bonus points!', 'success');
    
    // Store daily challenge in localStorage
    const today = new Date().toDateString();
    localStorage.setItem(`dailyChallenge_${today}`, JSON.stringify({
        started: true,
        gamesCompleted: 0,
        target: 3
    }));
}

// Save Game Score
async function saveGameScore(gameName, score) {
    if (!currentUser) {
        showToast('Please login to save your score!', 'error');
        return false;
    }
    
    try {
        await API.games.saveScore({ gameName, score });
        showToast(`Great job! You earned ${score} points!`, 'success');
        await loadUserData();
        updateDailyChallengeProgress();
        return true;
    } catch (error) {
        console.error('Error saving score:', error);
    }
    
    return false;
}

// Update Daily Challenge Progress
function updateDailyChallengeProgress() {
    const today = new Date().toDateString();
    const challenge = localStorage.getItem(`dailyChallenge_${today}`);
    
    if (challenge) {
        const data = JSON.parse(challenge);
        data.gamesCompleted++;
        localStorage.setItem(`dailyChallenge_${today}`, JSON.stringify(data));
        
        if (data.gamesCompleted >= data.target) {
            showToast('🎉 Congratulations! You completed today\'s daily challenge! +50 bonus points!', 'success');
            saveGameScore('Daily Challenge Bonus', 50);
        }
    }
}

// Allow games (and other pages) to refresh profile/progress after saves
window.loadUserData = loadUserData;

// Optional service worker (see /sw.js at site root). Do not put SW-only APIs (self.addEventListener install/fetch)
// in this file — that breaks the main page and does not register a real worker.
if ('serviceWorker' in navigator) {
    const swUrl = `${window.location.origin}/sw.js`;
    navigator.serviceWorker.register(swUrl).then(() => {
        console.log('[Learnified] Service worker registered:', swUrl);
    }).catch((err) => {
        console.log('[Learnified] Service worker not used:', err?.message || err);
    });
}