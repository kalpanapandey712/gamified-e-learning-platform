const mongoose = require('mongoose');

const userStreakProfileSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true
        },
        dateKey: {
            type: String,
            required: true
        },
        currentStreakDays: {
            type: Number,
            default: 0
        },
        longestStreakDays: {
            type: Number,
            default: 0
        },
        lastActiveAt: {
            type: Date,
            default: null
        },
        riskScore: {
            type: Number,
            default: 0
        },
        bestTimeSlot: {
            type: String,
            default: '18:00'
        },
        fatigueScore: {
            type: Number,
            default: 0
        },
        features: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        },
        recommendation: {
            actionType: {
                type: String,
                enum: ['send_reminder', 'bonus_xp', 'streak_shield', 'skip'],
                default: 'send_reminder'
            },
            reason: {
                type: String,
                default: 'default_policy'
            }
        }
    },
    { timestamps: true }
);

userStreakProfileSchema.index({ userId: 1, dateKey: -1 }, { unique: true });
userStreakProfileSchema.index({ dateKey: -1, riskScore: -1 });

module.exports = mongoose.model('UserStreakProfile', userStreakProfileSchema);
