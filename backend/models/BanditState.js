const mongoose = require('mongoose');

const armSchema = new mongoose.Schema(
    {
        timeSlot: { type: String, required: true },
        pulls: { type: Number, default: 0 },
        rewardSum: { type: Number, default: 0 }
    },
    { _id: false }
);

const banditStateSchema = new mongoose.Schema(
    {
        segmentKey: {
            type: String,
            required: true,
            unique: true
        },
        arms: {
            type: [armSchema],
            default: [
                { timeSlot: '08:00', pulls: 0, rewardSum: 0 },
                { timeSlot: '12:00', pulls: 0, rewardSum: 0 },
                { timeSlot: '18:00', pulls: 0, rewardSum: 0 },
                { timeSlot: '21:00', pulls: 0, rewardSum: 0 }
            ]
        },
        updatedAt: {
            type: Date,
            default: Date.now
        }
    },
    { timestamps: true }
);

banditStateSchema.index({ segmentKey: 1 }, { unique: true });

module.exports = mongoose.model('BanditState', banditStateSchema);
