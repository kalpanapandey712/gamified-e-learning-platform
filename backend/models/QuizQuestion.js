// QuizQuestion Model (Daily Quiz)

const mongoose = require('mongoose');

const quizQuestionSchema = new mongoose.Schema({
    topic: {
        type: String,
        enum: ['math', 'english', 'hindi', 'gk'],
        default: 'gk'
    },
    grade: {
        type: Number,
        min: 1,
        max: 12,
        default: 1
    },
    questionText: {
        type: String,
        required: true,
        trim: true
    },
    options: {
        type: [String],
        validate: {
            validator: (arr) => Array.isArray(arr) && arr.length >= 2 && arr.length <= 6,
            message: 'Options must have 2 to 6 items'
        },
        required: true
    },
    correctIndex: {
        type: Number,
        required: true,
        min: 0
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

quizQuestionSchema.index({ topic: 1, grade: 1, isActive: 1 });

module.exports = mongoose.model('QuizQuestion', quizQuestionSchema);
