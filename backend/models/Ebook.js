// E-Book Model

const mongoose = require('mongoose');

const ebookSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    subject: {
        type: String,
        required: true,
        enum: ['math', 'english', 'hindi', 'gk', 'science']
    },
    grade: {
        type: Number,
        required: true,
        min: 1,
        max: 12
    },
    description: {
        type: String,
        required: true
    },
    content: {
        type: String,
        required: true
    },
    coverImage: {
        type: String,
        default: '📚'
    },
    pdfUrl: {
        type: String
    },
    author: {
        type: String,
        default: 'Learnified Team'
    },
    pages: {
        type: Number
    },
    downloads: {
        type: Number,
        default: 0
    },
    views: {
        type: Number,
        default: 0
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

// Increment views
ebookSchema.methods.incrementViews = async function() {
    this.views += 1;
    await this.save();
};

// Increment downloads
ebookSchema.methods.incrementDownloads = async function() {
    this.downloads += 1;
    await this.save();
};

// Static method to get recommended books
ebookSchema.statics.getRecommended = async function(userGrade) {
    return await this.find({
        isActive: true,
        grade: { $lte: userGrade + 1, $gte: userGrade - 1 }
    })
    .sort({ views: -1, downloads: -1 })
    .limit(5);
};

module.exports = mongoose.model('Ebook', ebookSchema);