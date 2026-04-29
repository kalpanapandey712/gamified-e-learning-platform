// VoicePrompt Model
// Stores the expected text for a voice practice prompt (English/Hindi).

const mongoose = require('mongoose');

const voicePromptSchema = new mongoose.Schema({
    topic: {
        type: String,
        enum: ['english', 'hindi'],
        required: true
    },
    expectedText: {
        type: String,
        required: true,
        trim: true,
        maxlength: 200
    },
    // Optional helper text shown to the student
    instruction: {
        type: String,
        trim: true,
        default: ''
    },
    isActive: {
        type: Boolean,
        default: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

voicePromptSchema.index({ topic: 1, isActive: 1 });

module.exports = mongoose.model('VoicePrompt', voicePromptSchema);

