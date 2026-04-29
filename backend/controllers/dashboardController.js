// Dashboard Controller

const User = require('../models/User');
const Game = require('../models/Game');

const getDashboard = async (req, res) => {
    try {
        const user = await User.findById(req.userId).select('progress stats');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Last 8 game scores for simple history display.
        const recentScores = await Game.find({ userId: req.userId })
            .sort({ playedAt: -1 })
            .limit(8)
            .select('gameName score playedAt');

        // Sum all tracked game time in seconds.
        const totalTimeAggregation = await Game.aggregate([
            { $match: { userId: user._id } },
            {
                $group: {
                    _id: null,
                    totalLearningTimeSeconds: { $sum: { $ifNull: ['$details.timeSpent', 0] } }
                }
            }
        ]);

        const totalLearningTimeSeconds = totalTimeAggregation[0]?.totalLearningTimeSeconds || 0;

        return res.json({
            progress: {
                math: user.progress.math || 0,
                english: user.progress.english || 0
            },
            recentScores,
            highestScore: user.stats.highestScore || 0,
            totalLearningTimeSeconds
        });
    } catch (error) {
        console.error('Get dashboard error:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

const getRecommendation = async (req, res) => {
    try {
        const user = await User.findById(req.userId).select('progress');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const mathScore = Number(user.progress.math || 0);
        const englishScore = Number(user.progress.english || 0);

        let recommendation = 'Great work! Keep practicing both Math and English.';

        if (mathScore < 50 && englishScore < 50) {
            recommendation = 'You should practice multiplication today and improve your English vocabulary.';
        } else if (mathScore < 50) {
            recommendation = 'You should practice multiplication today.';
        } else if (englishScore < 50) {
            recommendation = 'You should improve your English vocabulary.';
        }

        return res.json({
            recommendation,
            scores: { math: mathScore, english: englishScore }
        });
    } catch (error) {
        console.error('Get recommendation error:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    getDashboard,
    getRecommendation
};
