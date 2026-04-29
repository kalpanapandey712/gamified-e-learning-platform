// Helper functions

// Format date
const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
};

// Format time
const formatTime = (date) => {
    return new Date(date).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit'
    });
};

// Calculate level from points
const calculateLevel = (points) => {
    return Math.floor(points / 500) + 1;
};

// Calculate points needed for next level
const pointsToNextLevel = (points) => {
    const currentLevel = calculateLevel(points);
    const nextLevelPoints = currentLevel * 500;
    return nextLevelPoints - points;
};

// Generate random badge
const generateBadge = (name, icon) => {
    return {
        name,
        icon,
        earnedAt: new Date()
    };
};

// Validate email
const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
};

// Truncate text
const truncateText = (text, maxLength) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
};

// Get time ago
const getTimeAgo = (date) => {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    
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
};

// Shuffle array
const shuffleArray = (array) => {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
};

// Calculate accuracy
const calculateAccuracy = (correct, total) => {
    if (total === 0) return 0;
    return (correct / total) * 100;
};

// Get grade from age
const getGradeFromAge = (age) => {
    if (age < 5) return 1;
    if (age >= 5 && age <= 6) return 1;
    if (age >= 6 && age <= 7) return 2;
    if (age >= 7 && age <= 8) return 3;
    if (age >= 8 && age <= 9) return 4;
    if (age >= 9 && age <= 10) return 5;
    if (age >= 10 && age <= 11) return 6;
    if (age >= 11 && age <= 12) return 7;
    if (age >= 12 && age <= 13) return 8;
    if (age >= 13 && age <= 14) return 9;
    if (age >= 14 && age <= 15) return 10;
    if (age >= 15 && age <= 16) return 11;
    return 12;
};

module.exports = {
    formatDate,
    formatTime,
    calculateLevel,
    pointsToNextLevel,
    generateBadge,
    isValidEmail,
    truncateText,
    getTimeAgo,
    shuffleArray,
    calculateAccuracy,
    getGradeFromAge
};