const mongoose = require('mongoose');

const notificationLogSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true
        },
        decisionAt: {
            type: Date,
            default: Date.now,
            index: true
        },
        channel: {
            type: String,
            enum: ['push', 'email', 'in_app'],
            default: 'push'
        },
        timeSlot: {
            type: String,
            required: true
        },
        actionType: {
            type: String,
            enum: ['send_reminder', 'bonus_xp', 'streak_shield', 'skip'],
            default: 'send_reminder'
        },
        messageTemplateId: {
            type: String,
            default: ''
        },
        opened: {
            type: Boolean,
            default: false
        },
        clicked: {
            type: Boolean,
            default: false
        },
        engagedWithin24h: {
            type: Boolean,
            default: false
        },
        ignored: {
            type: Boolean,
            default: false
        },
        rewardValue: {
            type: Number,
            default: 0
        }
    },
    { timestamps: true }
);

notificationLogSchema.index({ userId: 1, decisionAt: -1 });
notificationLogSchema.index({ decisionAt: -1, channel: 1 });

module.exports = mongoose.model('NotificationLog', notificationLogSchema);
