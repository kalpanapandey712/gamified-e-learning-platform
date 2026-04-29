const mongoose = require('mongoose');

const streakEventSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true
        },
        eventType: {
            type: String,
            enum: ['login', 'lesson_complete', 'quiz_attempt', 'session_end'],
            required: true
        },
        eventTime: {
            type: Date,
            default: Date.now,
            index: true
        },
        sessionDurationSec: {
            type: Number,
            default: 0,
            min: 0
        },
        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        }
    },
    { timestamps: true }
);

streakEventSchema.index({ userId: 1, eventTime: -1 });
streakEventSchema.index({ eventType: 1, eventTime: -1 });

module.exports = mongoose.model('StreakEvent', streakEventSchema);
