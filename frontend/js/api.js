// API Service for Learnified — always use absolute API base so fetch never hits the static site origin by mistake.

function resolveApiBaseUrl() {
    const w = window.API_BASE_URL;
    if (w && /^https?:\/\//i.test(String(w))) {
        return String(w).replace(/\/$/, '');
    }
    return 'http://localhost:5000/api';
}

const API_BASE_URL = resolveApiBaseUrl();
window.API_BASE_URL = API_BASE_URL;

/**
 * Full URL for one endpoint, e.g. http://localhost:5000/api/chatbot/ask
 * (helps debugging — same string as Network tab).
 */
function buildApiUrl(endpoint) {
    const base = API_BASE_URL.replace(/\/$/, '');
    const path = String(endpoint || '').startsWith('/') ? endpoint : `/${endpoint}`;
    return `${base}${path}`;
}
window.buildApiUrl = buildApiUrl;

/**
 * Only the Learnified JWT (stored as "token") works with backend authMiddleware.
 * Do NOT send Firebase ID tokens here — the server will reject them with 401.
 */
function getStoredAuthToken() {
    return localStorage.getItem('token') || null;
}

/** Base URL of the API server without trailing /api (for static files like /uploads/...). */
function getApiServerOrigin() {
    return String(API_BASE_URL).replace(/\/api\/?$/, '');
}
window.getApiServerOrigin = getApiServerOrigin;

async function parseJsonResponse(response) {
    const text = await response.text();
    if (!text) return {};
    try {
        return JSON.parse(text);
    } catch (e) {
        console.warn('API: non-JSON response', response.status, text.slice(0, 120));
        return { message: text || 'Invalid server response' };
    }
}

function isJwtSessionPresent() {
    return Boolean(localStorage.getItem('token'));
}

// Generic fetch function with authentication
async function apiFetch(endpoint, options = {}) {
    const skipLogoutOn401 = options.skipLogoutOn401 === true;
    const fetchOptions = { ...options };
    delete fetchOptions.skipLogoutOn401;

    const token = getStoredAuthToken();

    const headers = {
        'Content-Type': 'application/json',
        ...fetchOptions.headers
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const url = buildApiUrl(endpoint);

    const config = {
        ...fetchOptions,
        headers
    };

    try {
        const response = await fetch(url, config);
        const data = await parseJsonResponse(response);

        if (!response.ok) {
            if (response.status === 401 && !skipLogoutOn401) {
                if (isJwtSessionPresent()) {
                    localStorage.removeItem('token');
                    localStorage.removeItem('user');
                    localStorage.removeItem('rememberMe');
                    if (window.location && !String(window.location.pathname).includes('role-select')) {
                        window.location.href = 'role-select.html';
                    }
                }
            }
            throw new Error(data.message || data.error || 'Something went wrong');
        }

        return data;
    } catch (error) {
        console.error('API Error:', url, error);
        throw error;
    }
}

async function apiUpload(endpoint, formData) {
    const token = getStoredAuthToken();
    const headers = {};
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const url = buildApiUrl(endpoint);
    const response = await fetch(url, {
        method: 'POST',
        headers,
        body: formData
    });

    const data = await parseJsonResponse(response);
    if (!response.ok) {
        throw new Error(data.message || 'Upload failed');
    }
    return data;
}

// Auth APIs
const authAPI = {
    register: (userData) => apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify(userData)
    }),
    
    login: (credentials) => apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials)
    }),
    
    getProfile: () => apiFetch('/auth/profile'),
    
    updateProfile: (profileData) => apiFetch('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(profileData)
    }),
    
    changePassword: (passwordData) => apiFetch('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(passwordData)
    }),
    
    forgotPassword: (email) => apiFetch('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email })
    }),
    
    resetPassword: (email, otp, newPassword) => apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, otp, newPassword })
    })
};

// Game APIs
const gameAPI = {
    saveScore: (gameData) => apiFetch('/games/save-score', {
        method: 'POST',
        body: JSON.stringify(gameData)
    }),
    
    getLeaderboard: (gameName, limit = 10) => apiFetch(`/games/leaderboard/${gameName}?limit=${limit}`),
    
    getUserScores: () => apiFetch('/games/my-scores'),
    
    getGameStats: (gameName) => apiFetch(`/games/stats/${gameName}`),
    
    getDailyChallenge: () => apiFetch('/games/daily-challenge'),
    
    submitDailyChallenge: (challengeId, score) => apiFetch('/games/daily-challenge/submit', {
        method: 'POST',
        body: JSON.stringify({ challengeId, score })
    }),

    getGrammarQuestions: (level = 'easy', count = 8) =>
        apiFetch(
            `/games/grammar/questions?level=${encodeURIComponent(level)}&count=${encodeURIComponent(count)}`,
            { skipLogoutOn401: true }
        ),

    saveGrammarProgress: (payload) => apiFetch('/games/grammar/progress', {
        method: 'POST',
        body: JSON.stringify(payload || {})
    })
};

// E-Book APIs
const ebookAPI = {
    getCatalogBooks: (filters = {}) => {
        const params = new URLSearchParams();
        params.set('class', String(filters.class || 'all'));
        params.set('subject', String(filters.subject || 'all'));
        params.set('stream', String(filters.stream || 'all'));
        if (filters.q) params.set('q', String(filters.q));
        return apiFetch(`/ebooks/catalog?${params.toString()}`);
    },

    getAllBooks: (subject = 'all', grade = null) => {
        const params = new URLSearchParams();
        params.set('subject', subject);
        if (grade !== null && grade !== undefined && grade !== '') {
            params.set('grade', String(grade));
        }
        return apiFetch(`/ebooks?${params.toString()}`);
    },

    getExternalBooks: (subject = 'all', grade = null, q = '') => {
        const params = new URLSearchParams();
        params.set('subject', subject);
        if (grade !== null && grade !== undefined && grade !== '') {
            params.set('grade', String(grade));
        }
        if (q) {
            params.set('q', q);
        }
        return apiFetch(`/ebooks/external?${params.toString()}`);
    },
    
    getBookById: (bookId) => apiFetch(`/ebooks/${bookId}`),
    
    searchBooks: (query) => apiFetch(`/ebooks/search?q=${query}`),
    
    getBookContent: (bookId) => apiFetch(`/ebooks/${bookId}/content`),
    
    downloadBook: (bookId) => {
        const token = localStorage.getItem('token');
        window.open(`${API_BASE_URL}/ebooks/${bookId}/download?token=${token}`, '_blank');
    },
    
    markAsRead: (bookId) => apiFetch(`/ebooks/${bookId}/read`, {
        method: 'POST'
    }),
    
    getReadingProgress: () => apiFetch('/ebooks/progress'),
    
    getRecommendedBooks: () => apiFetch('/ebooks/recommended')
};

// Dictionary APIs
const dictionaryAPI = {
    searchWord: (word, language = 'english') => {
        const params = new URLSearchParams();
        params.set('word', String(word || ''));
        params.set('lang', String(language || 'english'));
        return apiFetch(`/dictionary/search?${params.toString()}`);
    },
    
    getWordOfDay: () => apiFetch('/dictionary/word-of-day'),
    
    addToFavorites: (wordId) => apiFetch(`/dictionary/favorites/${wordId}`, {
        method: 'POST'
    }),
    
    getFavorites: () => apiFetch('/dictionary/favorites'),
    
    getRecentSearches: () => apiFetch('/dictionary/recent'),
    
    getPopularWords: () => apiFetch('/dictionary/popular'),
    
    getPronunciation: (word, language = 'english') =>
        `${API_BASE_URL}/dictionary/pronounce/${encodeURIComponent(word)}?lang=${encodeURIComponent(language)}`
};

// User Progress APIs
const progressAPI = {
    getProgress: () => apiFetch('/auth/progress'),
    
    updateProgress: (subject, progress) => apiFetch('/auth/progress', {
        method: 'PUT',
        body: JSON.stringify({ subject, progress })
    }),
    
    getBadges: () => apiFetch('/users/badges'),
    
    getAchievements: () => apiFetch('/users/achievements'),
    
    getStats: () => apiFetch('/users/stats'),
    
    getActivityLog: () => apiFetch('/users/activity')
};

// Notification APIs
const notificationAPI = {
    getNotifications: () => apiFetch('/notifications'),
    
    markAsRead: (notificationId) => apiFetch(`/notifications/${notificationId}/read`, {
        method: 'POST'
    }),
    
    markAllAsRead: () => apiFetch('/notifications/read-all', {
        method: 'POST'
    }),
    
    getSettings: () => apiFetch('/notifications/settings'),
    
    updateSettings: (settings) => apiFetch('/notifications/settings', {
        method: 'PUT',
        body: JSON.stringify(settings)
    })
};

const adminAPI = {
    getOverview: () => apiFetch('/admin/overview'),
    getAnalytics: () => apiFetch('/admin/analytics'),
    getStudents: () => apiFetch('/admin/students'),
    getMaterials: () => apiFetch('/admin/materials'),
    getLeaderboard: () => apiFetch('/admin/leaderboard'),
    getStreakRiskUsers: ({ limit = 20, minRisk = 0.5, dateKey = '' } = {}) => {
        const params = new URLSearchParams();
        params.set('limit', String(limit));
        params.set('minRisk', String(minRisk));
        if (dateKey) params.set('dateKey', String(dateKey));
        return apiFetch(`/admin/streak-risk?${params.toString()}`);
    },
    rebuildStreakProfiles: (limit = 1000) => apiFetch('/admin/streak/rebuild', {
        method: 'POST',
        body: JSON.stringify({ limit })
    }),
    assignReward: (payload) => apiFetch('/admin/rewards', {
        method: 'POST',
        body: JSON.stringify(payload)
    }),
    uploadMaterial: (formData) => apiUpload('/admin/materials', formData)
};

const materialAPI = {
    getMyMaterials: (subject = 'all') => {
        const params = new URLSearchParams();
        params.set('subject', subject);
        return apiFetch(`/materials/my?${params.toString()}`);
    }
};

const chatbotAPI = {
    ask: (question) =>
        apiFetch('/chatbot/ask', {
            method: 'POST',
            body: JSON.stringify({ question }),
            // Chatbot may 401 when not logged in — do not wipe session / redirect from this call
            skipLogoutOn401: true
        })
};

const dashboardAPI = {
    getDashboard: () => apiFetch('/dashboard'),
    getRecommendation: () => apiFetch('/recommendation')
};

const notesAPI = {
    getNotes: () => apiFetch('/notes'),
    saveNote: (content) => apiFetch('/notes', {
        method: 'POST',
        body: JSON.stringify({ content })
    })
};

const dailyQuizAPI = {
    getToday: () => apiFetch('/daily-quiz/today'),
    submitAttempt: (payload) => apiFetch('/daily-quiz/attempt', {
        method: 'POST',
        body: JSON.stringify(payload)
    }),
    getProgress: () => apiFetch('/daily-quiz/progress')
};

const voiceAPI = {
    // Get an expected sentence/word for the student to practice
    getPrompt: (topic = 'english') => apiFetch(`/voice/prompt?topic=${encodeURIComponent(topic)}`),
    // Compare transcript with the expected prompt (promptId -> expected text)
    compare: (payload) => apiFetch('/voice/compare', {
        method: 'POST',
        body: JSON.stringify(payload)
    }),
    // Fetch recent voice attempts
    getHistory: (limit = 10) => apiFetch(`/voice/history?limit=${encodeURIComponent(limit)}`),
    deleteAttempt: (attemptId) => apiFetch(`/voice/attempts/${attemptId}`, {
        method: 'DELETE'
    }),
    clearHistory: () => apiFetch('/voice/history', {
        method: 'DELETE'
    })
};

// Export APIs
window.API = {
    auth: authAPI,
    games: gameAPI,
    ebooks: ebookAPI,
    dictionary: dictionaryAPI,
    progress: progressAPI,
    notifications: notificationAPI,
    admin: adminAPI,
    materials: materialAPI,
    chatbot: chatbotAPI,
    dashboard: dashboardAPI,
    notes: notesAPI,
    dailyQuiz: dailyQuizAPI,
    voice: voiceAPI
};