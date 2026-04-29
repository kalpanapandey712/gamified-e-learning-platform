// Dictionary Model

const mongoose = require('mongoose');

const dictionarySchema = new mongoose.Schema({
    word: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        uppercase: true
    },
    meaning: {
        type: String,
        required: true
    },
    language: {
        type: String,
        required: true,
        enum: ['english', 'hindi']
    },
    example: {
        type: String
    },
    partOfSpeech: {
        type: String,
        enum: ['noun', 'verb', 'adjective', 'adverb', 'pronoun', 'preposition', 'conjunction', 'interjection']
    },
    synonyms: [String],
    antonyms: [String],
    pronunciation: {
        type: String
    },
    popularity: {
        type: Number,
        default: 0
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Index for search
dictionarySchema.index({ word: 'text', meaning: 'text' });

// Increment popularity
dictionarySchema.methods.incrementPopularity = async function() {
    this.popularity += 1;
    await this.save();
};

// Static method to get word of the day
dictionarySchema.statics.getWordOfDay = async function() {
    const count = await this.countDocuments();
    const random = Math.floor(Math.random() * count);
    return await this.findOne().skip(random);
};

// Static method to get popular words
dictionarySchema.statics.getPopularWords = async function(limit = 10) {
    return await this.find()
        .sort({ popularity: -1 })
        .limit(limit);
};

module.exports = mongoose.model('Dictionary', dictionarySchema);