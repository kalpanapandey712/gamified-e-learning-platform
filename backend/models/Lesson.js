// Lesson model for Duolingo-like learning system

const mongoose = require('mongoose');

const LessonQuestionSchema = new mongoose.Schema(
    {
        type: {
            type: String,
            enum: ['mcq', 'matching', 'fill_blank'],
            required: true
        },
        // Shared fields
        question: { type: String, default: '' },

        // MCQ fields
        options: { type: [String], default: [] },
        correctIndex: { type: Number, default: -1 },

        // Matching fields
        pairs: {
            type: [
                new mongoose.Schema(
                    {
                        left: { type: String, required: true },
                        right: { type: String, required: true }
                    },
                    { _id: false }
                )
            ],
            default: []
        },

        // Fill in the blanks fields
        before: { type: String, default: '' },
        after: { type: String, default: '' },
        correctAnswer: { type: String, default: '' }
    },
    { _id: false }
);

const lessonSchema = new mongoose.Schema({
    level: {
        type: String,
        enum: ['beginner', 'intermediate', 'advanced'],
        required: true
    },
    title: {
        type: String,
        required: true
    },
    description: {
        type: String,
        default: ''
    },
    order: {
        type: Number,
        default: 0
    },
    questionPool: {
        type: [LessonQuestionSchema],
        default: []
    }
});

lessonSchema.index({ level: 1, order: 1 });

module.exports = mongoose.model('Lesson', lessonSchema);

