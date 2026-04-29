// VoicePractice Model
// Stores student voice attempt transcripts and computed accuracy.

const mongoose = require('mongoose');

const voicePracticeSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    topic: {
        type: String,
        enum: ['english', 'hindi'],
        required: true
    },
    promptId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'VoicePrompt',
        required: true
    },
    expectedText: {
        type: String,
        required: true,
        trim: true,
        maxlength: 200
    },
    transcript: {
        type: String,
        required: true,
        trim: true,
        maxlength: 200
    },
    accuracy: {
        // 0..100
        type: Number,
        required: true,
        min: 0,
        max: 100
    },
    feedback: {
        type: String,
        required: true,
        trim: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

voicePracticeSchema.index({ userId: 1, topic: 1, createdAt: -1 });

module.exports = mongoose.model('VoicePractice', voicePracticeSchema);

