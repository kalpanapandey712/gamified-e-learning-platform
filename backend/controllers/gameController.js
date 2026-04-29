// Game Controller

const Game = require('../models/Game');
const User = require('../models/User');
const mongoose = require('mongoose');

function randomPick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function buildFillBlankQuestion(level) {
    const templates = level === 'hard'
        ? [
            { sentence: 'If I ____ earlier, I would not have missed the bus.', answer: 'had left' },
            { sentence: 'Neither of the boys ____ ready for the exam.', answer: 'is' },
            { sentence: 'She ____ in Delhi for five years before moving.', answer: 'had lived' }
        ]
        : level === 'medium'
            ? [
                { sentence: 'She ____ to school every day.', answer: 'goes' },
                { sentence: 'They ____ watching a movie now.', answer: 'are' },
                { sentence: 'He ____ his homework yesterday.', answer: 'did' }
            ]
            : [
                { sentence: 'I ____ a student.', answer: 'am' },
                { sentence: 'We ____ friends.', answer: 'are' },
                { sentence: 'The cat ____ on the mat.', answer: 'is' }
            ];
    const item = randomPick(templates);
    const distractors = level === 'hard'
        ? ['left', 'has left', 'leave']
        : level === 'medium'
            ? ['go', 'went', 'going']
            : ['is', 'are', 'am'].filter((w) => w !== item.answer);
    const options = shuffle([item.answer, ...distractors.slice(0, 3)]);
    return {
        type: 'fill_blank',
        question: item.sentence,
        options,
        correctAnswer: item.answer,
        explanation: `Use "${item.answer}" in this sentence.`
    };
}

function buildErrorDetectionQuestion(level) {
    const bank = level === 'hard'
        ? [
            { sentence: 'Each of the players are responsible for their kit.', wrong: 'are', correct: 'is' },
            { sentence: 'Neither the teacher nor the students was late.', wrong: 'was', correct: 'were' },
            { sentence: 'He don’t know the answer.', wrong: 'don’t', correct: "doesn't" }
        ]
        : level === 'medium'
            ? [
                { sentence: 'She go to market every day.', wrong: 'go', correct: 'goes' },
                { sentence: 'They is ready for class.', wrong: 'is', correct: 'are' },
                { sentence: 'I has a blue pen.', wrong: 'has', correct: 'have' }
            ]
            : [
                { sentence: 'He are my brother.', wrong: 'are', correct: 'is' },
                { sentence: 'We is happy.', wrong: 'is', correct: 'are' },
                { sentence: 'I ams a student.', wrong: 'ams', correct: 'am' }
            ];
    const item = randomPick(bank);
    return {
        type: 'error_detection',
        question: `Find the wrong word: "${item.sentence}"`,
        options: shuffle([item.wrong, item.correct, 'No error', 'Not sure']),
        correctAnswer: item.wrong,
        explanation: `Wrong word: "${item.wrong}". Correct usage: "${item.correct}".`
    };
}

function buildSentenceCorrectionQuestion(level) {
    const bank = level === 'hard'
        ? [
            { wrong: 'Hardly had I reached when the train left.', correct: 'Hardly had I reached when the train left.' },
            { wrong: 'No sooner did he arrive then it started raining.', correct: 'No sooner did he arrive than it started raining.' },
            { wrong: 'She said that she will come the next day.', correct: 'She said that she would come the next day.' }
        ]
        : level === 'medium'
            ? [
                { wrong: 'She don’t like tea.', correct: "She doesn't like tea." },
                { wrong: 'He have two pencils.', correct: 'He has two pencils.' },
                { wrong: 'They was playing football.', correct: 'They were playing football.' }
            ]
            : [
                { wrong: 'I is a boy.', correct: 'I am a boy.' },
                { wrong: 'She are happy.', correct: 'She is happy.' },
                { wrong: 'We has a dog.', correct: 'We have a dog.' }
            ];
    const item = randomPick(bank);
    const options = shuffle([
        item.correct,
        item.wrong,
        item.correct.replace('.', '!'),
        item.correct.replace(' ', '  ')
    ]).slice(0, 4);
    if (!options.includes(item.correct)) options[0] = item.correct;
    return {
        type: 'sentence_correction',
        question: `Choose the correct sentence for: "${item.wrong}"`,
        options,
        correctAnswer: item.correct,
        explanation: `Correct sentence: "${item.correct}".`
    };
}

function buildMcqQuestion(level) {
    const bank = level === 'hard'
        ? [
            { q: 'Choose the correct passive voice:', options: ['The task completed by her.', 'The task was completed by her.', 'The task is complete by her.', 'The task had complete by her.'], a: 'The task was completed by her.' },
            { q: 'Identify the subordinating conjunction:', options: ['and', 'but', 'because', 'so'], a: 'because' }
        ]
        : level === 'medium'
            ? [
                { q: 'Choose the correct article: ____ apple a day keeps the doctor away.', options: ['A', 'An', 'The', 'No article'], a: 'An' },
                { q: 'Which is a pronoun?', options: ['Quickly', 'Beautiful', 'They', 'Run'], a: 'They' }
            ]
            : [
                { q: 'Which one is a noun?', options: ['Run', 'School', 'Fast', 'Blue'], a: 'School' },
                { q: 'Choose the correct word: She ____ playing.', options: ['is', 'are', 'am', 'be'], a: 'is' }
            ];
    const item = randomPick(bank);
    return {
        type: 'mcq',
        question: item.q,
        options: item.options,
        correctAnswer: item.a,
        explanation: `Correct answer: "${item.a}".`
    };
}

function generateGrammarQuestions(level = 'easy', count = 8) {
    const safeLevel = ['easy', 'medium', 'hard'].includes(level) ? level : 'easy';
    const safeCount = Math.max(4, Math.min(20, Number(count) || 8));
    const builders = [
        buildFillBlankQuestion,
        buildErrorDetectionQuestion,
        buildSentenceCorrectionQuestion,
        buildMcqQuestion
    ];
    const questions = [];
    for (let i = 0; i < safeCount; i++) {
        const builder = builders[i % builders.length];
        questions.push({
            id: `${safeLevel}-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
            level: safeLevel,
            ...builder(safeLevel)
        });
    }
    return shuffle(questions);
}

// Save Game Score
const saveScore = async (req, res) => {
    try {
        const { gameName, score, details } = req.body;
        const userId = req.userId;
        
        // Create game record
        const game = new Game({
            userId,
            gameName,
            score,
            details
        });
        
        await game.save();
        
        // Update user stats
        const user = await User.findById(userId);
        await user.updateStats(score, gameName);
        
        // Update subject progress based on game type
        const name = String(gameName || '').toLowerCase();
        let subject = null;
        if (name.includes('math')) subject = 'math';
        else if (name.includes('word') || name.includes('spelling') || name.includes('english') || name.includes('grammar')) subject = 'english';
        else if (name.includes('hindi')) subject = 'hindi';
        else if (name.includes('gk') || name.includes('general')) subject = 'gk';
        
        if (subject && user.progress[subject] < 100) {
            const numericScore = Number(score) || 0;
            const increment = Math.min(numericScore / 100, 10);
            user.progress[subject] = Math.min(user.progress[subject] + increment, 100);
            await user.save();
        }
        
        res.json({
            message: 'Score saved successfully',
            score: game.score,
            totalPoints: user.stats.totalPoints,
            level: user.stats.currentLevel
        });
    } catch (error) {
        console.error('Save score error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Get Leaderboard
const getLeaderboard = async (req, res) => {
    try {
        const { gameName = 'all', limit = 10 } = req.query;
        
        const leaderboard = await Game.getLeaderboard(gameName, parseInt(limit));
        
        res.json(leaderboard);
    } catch (error) {
        console.error('Get leaderboard error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Get User Scores
const getUserScores = async (req, res) => {
    try {
        const stats = await Game.getUserStats(req.userId);
        res.json(stats);
    } catch (error) {
        console.error('Get user scores error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Get Game Stats
const getGameStats = async (req, res) => {
    try {
        const { gameName } = req.params;
        const userId = req.userId;
        
        const stats = await Game.aggregate([
            { $match: { userId: new mongoose.Types.ObjectId(String(userId)), gameName } },
            {
                $group: {
                    _id: null,
                    totalScore: { $sum: '$score' },
                    gamesPlayed: { $sum: 1 },
                    highestScore: { $max: '$score' },
                    averageScore: { $avg: '$score' },
                    bestAccuracy: { $max: '$details.accuracy' }
                }
            }
        ]);
        
        res.json(stats[0] || { totalScore: 0, gamesPlayed: 0, highestScore: 0, averageScore: 0, bestAccuracy: 0 });
    } catch (error) {
        console.error('Get game stats error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Get Daily Challenge
const getDailyChallenge = async (req, res) => {
    try {
        // Generate daily challenge based on date
        const today = new Date().toDateString();
        const hash = today.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        
        const challenges = [
            { id: 1, name: 'Math Master', description: 'Score 100 points in Math Challenge', target: 100, reward: 50 },
            { id: 2, name: 'Word Wizard', description: 'Find 5 words in Word Builder', target: 5, reward: 50 },
            { id: 3, name: 'Hindi Hero', description: 'Get 5 correct answers in Hindi Game', target: 5, reward: 50 },
            { id: 4, name: 'Perfect Score', description: 'Get 100% accuracy in any game', target: 100, reward: 100 },
            { id: 5, name: 'Quick Learner', description: 'Play 3 different games', target: 3, reward: 75 }
        ];
        
        const challenge = challenges[hash % challenges.length];
        
        res.json({
            ...challenge,
            date: today
        });
    } catch (error) {
        console.error('Get daily challenge error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Submit Daily Challenge
const submitDailyChallenge = async (req, res) => {
    try {
        const { challengeId, score } = req.body;
        
        // Check if already completed today
        const today = new Date().toDateString();
        const user = await User.findById(req.userId);
        
        const completedToday = user.recentActivities.some(
            activity => (activity.kind === 'challenge') &&
                        String(activity.title || '').includes(today) &&
                        String(activity.title || '').includes(challengeId)
        );
        
        if (completedToday) {
            return res.status(400).json({ message: 'Daily challenge already completed today' });
        }
        
        // Award bonus points
        const bonus = 50;
        user.stats.totalPoints += bonus;
        
        // Add to activities
        user.recentActivities.unshift({
            kind: 'challenge',
            title: `Completed Daily Challenge ${challengeId}`,
            description: `Earned ${bonus} bonus points`,
            timestamp: new Date()
        });
        
        await user.save();
        
        res.json({
            message: 'Daily challenge completed!',
            bonus,
            totalPoints: user.stats.totalPoints
        });
    } catch (error) {
        console.error('Submit daily challenge error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Dynamic Grammar Questions (non-static)
const getGrammarQuestions = async (req, res) => {
    try {
        const level = String(req.query.level || 'easy').toLowerCase();
        const count = Number(req.query.count || 8);
        const questions = generateGrammarQuestions(level, count);
        res.json({
            success: true,
            level,
            questions
        });
    } catch (error) {
        console.error('Get grammar questions error:', error);
        res.status(500).json({ success: false, message: 'Unable to generate grammar questions' });
    }
};

// Save grammar level progress in user activity (bonus: DB progress save)
const saveGrammarProgress = async (req, res) => {
    try {
        const user = await User.findById(req.userId);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        const level = String(req.body.level || 'easy');
        const score = Number(req.body.score || 0);
        const accuracy = Number(req.body.accuracy || 0);
        user.recentActivities.unshift({
            kind: 'quiz',
            title: `Grammar Level ${level}`,
            description: `Score ${score} | Accuracy ${accuracy}%`,
            timestamp: new Date()
        });
        if (user.recentActivities.length > 10) {
            user.recentActivities = user.recentActivities.slice(0, 10);
        }
        // grammar contributes to English progress
        if (user.progress.english < 100) {
            const increment = Math.min(Math.max(score / 100, 1), 10);
            user.progress.english = Math.min(100, user.progress.english + increment);
        }
        await user.save();
        res.json({ success: true, englishProgress: user.progress.english });
    } catch (error) {
        console.error('Save grammar progress error:', error);
        res.status(500).json({ success: false, message: 'Unable to save grammar progress' });
    }
};

module.exports = {
    saveScore,
    getLeaderboard,
    getUserScores,
    getGameStats,
    getDailyChallenge,
    submitDailyChallenge,
    getGrammarQuestions,
    saveGrammarProgress
};