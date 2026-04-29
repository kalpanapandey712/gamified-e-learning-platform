// Game Model

const mongoose = require('mongoose');

const gameSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    gameName: {
        type: String,
        required: true,
        enum: [
            'Math Challenge',
            'Word Builder',
            'Hindi Shabd Gyan',
            'Memory Match',
            'Four Pictures One Word',
            'Spelling Bee',
            'Daily Challenge Bonus',
            'Grammar Improvement Game'
        ]
    },
    score: {
        type: Number,
        required: true
    },
    details: {
        correctAnswers: Number,
        totalQuestions: Number,
        accuracy: Number,
        bonus: Number,
        timeSpent: Number
    },
    playedAt: {
        type: Date,
        default: Date.now
    }
});

// Index for faster queries
gameSchema.index({ userId: 1, gameName: 1 });
gameSchema.index({ playedAt: -1 });

// Static method to get leaderboard
gameSchema.statics.getLeaderboard = async function(gameName, limit = 10) {
    const query = gameName === 'all' ? {} : { gameName };
    
    const leaderboard = await this.aggregate([
        { $match: query },
        {
            $group: {
                _id: '$userId',
                totalScore: { $sum: '$score' },
                gamesPlayed: { $sum: 1 },
                highestScore: { $max: '$score' }
            }
        },
        { $sort: { totalScore: -1 } },
        { $limit: limit },
        {
            $lookup: {
                from: 'users',
                localField: '_id',
                foreignField: '_id',
                as: 'user'
            }
        },
        {
            $project: {
                name: { $arrayElemAt: ['$user.fullName', 0] },
                totalScore: 1,
                gamesPlayed: 1,
                highestScore: 1
            }
        }
    ]);
    
    return leaderboard;
};

// Static method to get user stats
gameSchema.statics.getUserStats = async function(userId) {
    const objectId = new mongoose.Types.ObjectId(userId);
    const stats = await this.aggregate([
        { $match: { userId: objectId } },
        {
            $group: {
                _id: '$gameName',
                totalScore: { $sum: '$score' },
                gamesPlayed: { $sum: 1 },
                highestScore: { $max: '$score' },
                averageScore: { $avg: '$score' }
            }
        }
    ]);
    
    const totalStats = await this.aggregate([
        { $match: { userId: objectId } },
        {
            $group: {
                _id: null,
                overallScore: { $sum: '$score' },
                totalGames: { $sum: 1 },
                bestScore: { $max: '$score' }
            }
        }
    ]);
    
    return {
        byGame: stats,
        overall: totalStats[0] || { overallScore: 0, totalGames: 0, bestScore: 0 }
    };
};

module.exports = mongoose.model('Game', gameSchema);