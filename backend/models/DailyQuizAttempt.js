// DailyQuizAttempt Model

const mongoose = require('mongoose');

const dailyQuizAttemptSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    dateKey: {
        // YYYY-MM-DD (server local date)
        type: String,
        required: true
    },
    answers: [{
        questionId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'QuizQuestion',
            required: true
        },
        selectedIndex: {
            type: Number,
            required: true
        },
        isCorrect: {
            type: Boolean,
            default: false
        }
    }],
    score: {
        type: Number,
        default: 0
    },
    totalQuestions: {
        type: Number,
        default: 0
    },
    durationSeconds: {
        type: Number,
        default: 0
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

dailyQuizAttemptSchema.index({ userId: 1, dateKey: 1 }, { unique: true });
dailyQuizAttemptSchema.index({ createdAt: -1 });

module.exports = mongoose.model('DailyQuizAttempt', dailyQuizAttemptSchema);
