// User Model

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    fullName: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: true
    },
    grade: {
        type: Number,
        required: true,
        min: 1,
        max: 12
    },
    role: {
        type: String,
        enum: ['student', 'teacher', 'admin'],
        default: 'student'
    },
    progress: {
        math: { type: Number, default: 0 },
        english: { type: Number, default: 0 },
        hindi: { type: Number, default: 0 },
        gk: { type: Number, default: 0 }
    },
    stats: {
        totalPoints: { type: Number, default: 0 },
        gamesPlayed: { type: Number, default: 0 },
        highestScore: { type: Number, default: 0 },
        currentLevel: { type: Number, default: 1 },
        streakDays: { type: Number, default: 0 },
        lastPlayed: { type: Date, default: Date.now },
        // Duolingo-like learning system streak & progress
        learningStreakDays: { type: Number, default: 0 },
        learningLastActiveDateKey: { type: String, default: null }, // YYYY-MM-DD
        learningXpTotal: { type: Number, default: 0 },
        learningCompletedLessonIds: { type: [String], default: [] },
        learningCompletedLevelKeys: { type: [String], default: [] },
        // Daily Quiz streak (separate from game streak)
        quizStreakDays: { type: Number, default: 0 },
        quizLastAttemptDateKey: { type: String, default: null },
        quizWeeklyGoalTarget: { type: Number, default: 5 }
    },
    badges: [{
        name: String,
        earnedAt: { type: Date, default: Date.now },
        icon: String
    }],
    achievements: [{
        name: String,
        description: String,
        earnedAt: { type: Date, default: Date.now }
    }],
    recentActivities: [{
        // NOTE: can't use field name `type` directly here, because Mongoose treats `{ type: ... }`
        // as the schema definition for the subdocument itself.
        kind: { type: String },
        title: { type: String },
        description: { type: String },
        timestamp: { type: Date, default: Date.now }
    }],
    settings: {
        language: { type: String, enum: ['english', 'hindi'], default: 'english' },
        darkMode: { type: Boolean, default: false },
        notifications: { type: Boolean, default: true }
    },
    passwordResetOtp: {
        type: String,
        default: null
    },
    passwordResetOtpExpires: {
        type: Date,
        default: null
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Hash password before saving
userSchema.pre('save', async function(next) {
    if (!this.isModified('password')) return next();
    
    try {
        const salt = await bcrypt.genSalt(10);
        this.password = await bcrypt.hash(this.password, salt);
        next();
    } catch (error) {
        next(error);
    }
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
};

// Update user stats
userSchema.methods.updateStats = async function(gameScore, gameName) {
    this.stats.totalPoints += gameScore;
    this.stats.gamesPlayed += 1;
    
    if (gameScore > this.stats.highestScore) {
        this.stats.highestScore = gameScore;
    }
    
    // Update level based on total points
    this.stats.currentLevel = Math.floor(this.stats.totalPoints / 500) + 1;
    
    // Update streak
    const today = new Date().toDateString();
    const lastPlayed = this.stats.lastPlayed ? new Date(this.stats.lastPlayed).toDateString() : null;
    
    if (lastPlayed === today) {
        // If this is the first play ever (or streak wasn't initialized), set streak to 1
        if (!this.stats.streakDays || this.stats.streakDays < 1) {
            this.stats.streakDays = 1;
        }
    } else if (lastPlayed === new Date(Date.now() - 86400000).toDateString()) {
        this.stats.streakDays += 1;
    } else {
        this.stats.streakDays = 1;
    }
    
    this.stats.lastPlayed = new Date();
    
    // Add recent activity
    this.recentActivities.unshift({
        kind: 'game',
        title: `Played ${gameName}`,
        description: `Scored ${gameScore} points`,
        timestamp: new Date()
    });
    
    // Keep only last 10 activities
    if (this.recentActivities.length > 10) {
        this.recentActivities = this.recentActivities.slice(0, 10);
    }
    
    // Check for badges
    await this.checkBadges();
    
    await this.save();
};

// Check and award badges
userSchema.methods.checkBadges = async function() {
    const newBadges = [];
    
    // Quick Learner badge (10 games)
    if (this.stats.gamesPlayed >= 10 && !this.badges.some(b => b.name === 'Quick Learner')) {
        newBadges.push({ name: 'Quick Learner', icon: 'fas fa-bolt' });
    }
    
    // Math Master badge (1000 points in math)
    if (this.progress.math >= 100 && !this.badges.some(b => b.name === 'Math Master')) {
        newBadges.push({ name: 'Math Master', icon: 'fas fa-calculator' });
    }
    
    // Word Wizard badge (1000 points in english)
    if (this.progress.english >= 100 && !this.badges.some(b => b.name === 'Word Wizard')) {
        newBadges.push({ name: 'Word Wizard', icon: 'fas fa-book' });
    }
    
    // Hindi Scholar badge (1000 points in hindi)
    if (this.progress.hindi >= 100 && !this.badges.some(b => b.name === 'Hindi Scholar')) {
        newBadges.push({ name: 'Hindi Scholar', icon: 'fas fa-language' });
    }
    
    // 7 Day Streak badge
    if (this.stats.streakDays >= 7 && !this.badges.some(b => b.name === '7 Day Streak')) {
        newBadges.push({ name: '7 Day Streak', icon: 'fas fa-fire' });
    }
    
    // Perfect Score badge
    if (this.stats.highestScore >= 500 && !this.badges.some(b => b.name === 'Perfect Score')) {
        newBadges.push({ name: 'Perfect Score', icon: 'fas fa-star' });
    }
    
    if (newBadges.length > 0) {
        this.badges.push(...newBadges);
    }
};

module.exports = mongoose.model('User', userSchema);